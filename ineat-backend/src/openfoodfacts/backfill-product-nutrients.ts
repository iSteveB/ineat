import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { backfillCiqualProducts } from '../ciqual/backfill-ciqual-products';
import { PrismaService } from '../prisma/prisma.service';
import { OpenFoodFactsLocalRepository } from './openfoodfacts-local.repository';
import {
  mapOpenFoodFactsNutrients,
  WITHOUT_NUTRIENTS,
} from './openfoodfacts-nutrients';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const REMOTE_FLAG = '--allow-remote';

export interface NutrientsBackfillResult {
  scanned: number;
  updated: number;
}

/** Vrai seulement si l'adresse désigne une base de cette machine. */
export const isLocalDatabase = (connectionString?: string): boolean => {
  try {
    return LOCAL_HOSTS.includes(new URL(connectionString ?? '').hostname);
  } catch {
    return false;
  }
};

/** Complète les produits à code-barres qui n'ont aucune valeur enregistrée. */
export async function backfillProductNutrients(
  prisma: Pick<PrismaService, 'product'>,
  openFoodFacts: Pick<OpenFoodFactsLocalRepository, 'findByBarcode'>,
): Promise<NutrientsBackfillResult> {
  const products = await prisma.product.findMany({
    where: { barcode: { not: null }, ...WITHOUT_NUTRIENTS },
    select: { id: true, barcode: true },
  });
  let updated = 0;

  for (const { id, barcode } of products) {
    if (!barcode) continue;
    const source = await openFoodFacts.findByBarcode(barcode);
    const nutrients = mapOpenFoodFactsNutrients(source?.nutriments);
    if (!nutrients) continue;

    const { count } = await prisma.product.updateMany({
      where: { id, ...WITHOUT_NUTRIENTS },
      data: { nutrients, updatedAt: new Date() },
    });
    updated += count;
  }

  return { scanned: products.length, updated };
}

async function main(): Promise<void> {
  if (
    !isLocalDatabase(process.env.DATABASE_URL) &&
    !process.argv.includes(REMOTE_FLAG)
  ) {
    throw new Error(
      `La base InEat n'est pas sur cette machine : rien n'a été modifié. Ajoutez ${REMOTE_FLAG} pour continuer malgré tout.`,
    );
  }

  const openFoodFacts = new OpenFoodFactsLocalRepository(new ConfigService());
  if (!openFoodFacts.isConfigured()) {
    throw new Error(
      "OPENFOODFACTS_DATABASE_URL est absente : rien n'a été modifié.",
    );
  }

  const prisma = new PrismaService();
  try {
    await prisma.$connect();
    const labels = await backfillProductNutrients(prisma, openFoodFacts);
    console.log(
      `Open Food Facts : ${labels.updated} produit(s) complété(s) sur ${labels.scanned} sans valeurs.`,
    );
    const averages = await backfillCiqualProducts(prisma);
    console.log(
      `Ciqual (fruits, légumes, viandes, poissons) : ${averages.updated} produit(s) complété(s).`,
    );
  } finally {
    await openFoodFacts.onModuleDestroy();
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
