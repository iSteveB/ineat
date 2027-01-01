import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { UnitType } from '../../inventory/dto/add-manual-product.dto';
import { suggestInvoiceStorageLocation } from '../../invoice/services/invoice-product-classification';
import { OpenFoodFactsInvoiceEnrichmentService } from '../../invoice/services/openfoodfacts-invoice-enrichment.service';
import { WITHOUT_NUTRIENTS } from '../../openfoodfacts/openfoodfacts-nutrients';
import { PrismaService } from '../../prisma/prisma.service';
import { BarcodeLookupDto, BarcodeProductDto } from '../dto/barcode-lookup.dto';
import { suggestProductCategory } from '../product-category-suggestion';

/**
 * Retrouve un produit scanné : d'abord sa fiche InEat, puis la copie locale
 * d'Open Food Facts, et seulement ensuite l'API publique.
 */
@Injectable()
export class BarcodeLookupService {
  private readonly logger = new Logger(BarcodeLookupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly openFoodFacts: OpenFoodFactsInvoiceEnrichmentService,
  ) {}

  async lookup(scannedBarcode: string): Promise<BarcodeLookupDto> {
    if (!/^\d{8,13}$/.test(scannedBarcode)) {
      throw new BadRequestException(
        'Un code-barres compte entre 8 et 13 chiffres',
      );
    }

    // Un code UPC à 12 chiffres est un EAN-13 sans son zéro de tête.
    const barcode =
      scannedBarcode.length === 12 ? `0${scannedBarcode}` : scannedBarcode;

    const knownProduct = await this.findKnownProduct([
      ...new Set([barcode, scannedBarcode]),
    ]);
    if (knownProduct) return { product: knownProduct };

    const result = await this.openFoodFacts.lookupBarcode(barcode);
    if (result.status === 'ERROR') {
      throw new ServiceUnavailableException(
        'La recherche du produit n’a pas abouti. Réessayez dans un instant.',
      );
    }
    const data = result.data;
    if (!data) return { product: null };

    const name = data.name?.trim() || null;
    const category = suggestProductCategory(
      this.getCanonicalTags(data.raw?.categories_tags, data.categoriesTags),
    );
    return {
      product: {
        barcode,
        isKnown: false,
        name,
        brand: data.brand?.trim() || null,
        imageUrl: data.imageUrl ?? null,
        unitType: UnitType.UNIT,
        category,
        storageLocation: suggestInvoiceStorageLocation({
          category,
          name: name ?? '',
        }),
        nutriscore: data.nutriscore ?? null,
        ecoscore: data.ecoscore ?? null,
        novascore: data.novascore ?? null,
        ingredients: data.ingredients?.trim() || null,
        nutrients: data.nutrients ?? null,
      },
    };
  }

  private async findKnownProduct(
    barcodes: string[],
  ): Promise<BarcodeProductDto | null> {
    const product = await this.prisma.product.findFirst({
      where: { barcode: { in: barcodes } },
      include: { Category: true },
    });
    if (!product) return null;

    if (product.barcode && !this.hasNutrients(product.nutrients)) {
      // Sans attendre : la fiche se complète pendant que l'écran s'affiche.
      void this.completeNutrients(product.id, product.barcode);
    }

    return {
      barcode: product.barcode ?? barcodes[0],
      isKnown: true,
      name: product.name,
      brand: product.brand,
      imageUrl: product.imageUrl,
      unitType: UnitType[product.unitType],
      category: product.Category.slug,
      storageLocation: suggestInvoiceStorageLocation({
        category: product.Category.slug,
        name: product.name,
      }),
      nutriscore: product.nutriscore,
      ecoscore: product.ecoscore,
      novascore: product.novascore,
      // La fiche les a déjà : ils ne seront pas enregistrés de nouveau.
      ingredients: null,
      nutrients: null,
    };
  }

  private hasNutrients(nutrients: unknown): boolean {
    return (
      typeof nutrients === 'object' &&
      nutrients !== null &&
      Object.keys(nutrients).length > 0
    );
  }

  private async completeNutrients(id: string, barcode: string): Promise<void> {
    try {
      const { data } = await this.openFoodFacts.lookupBarcode(barcode);
      if (!data?.nutrients) return;

      await this.prisma.product.updateMany({
        where: { id, ...WITHOUT_NUTRIENTS },
        data: { nutrients: data.nutrients, updatedAt: new Date() },
      });
    } catch (error) {
      this.logger.warn(
        `Valeurs nutritionnelles non complétées : ${error instanceof Error ? error.message : 'UNKNOWN_ERROR'}`,
      );
    }
  }

  /** Les étiquettes traduites en français ne servent pas à classer. */
  private getCanonicalTags(
    canonicalTags: unknown,
    fallback: string[] | undefined,
  ): string[] {
    return Array.isArray(canonicalTags)
      ? canonicalTags.filter((tag): tag is string => typeof tag === 'string')
      : (fallback ?? []);
  }
}
