import { Prisma } from '../../prisma/generated/prisma/client';

export type NutrientKey =
  | 'energy'
  | 'carbohydrates'
  | 'sugars'
  | 'proteins'
  | 'fats'
  | 'saturatedFats'
  | 'fiber'
  | 'salt';

export type ProductNutrients = Partial<Record<NutrientKey, number>>;

const SOURCE_KEYS: [NutrientKey, string[]][] = [
  ['energy', ['energy-kcal_100g', 'energy_kcal_100g']],
  ['carbohydrates', ['carbohydrates_100g']],
  ['sugars', ['sugars_100g']],
  ['proteins', ['proteins_100g']],
  ['fats', ['fat_100g']],
  ['saturatedFats', ['saturated-fat_100g']],
  ['fiber', ['fiber_100g']],
  ['salt', ['salt_100g']],
];

const toFiniteNumber = (value: unknown): number | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : undefined;
};

/** Valeurs pour 100 g d'une fiche Open Food Facts, `null` si aucune. */
export const mapOpenFoodFactsNutrients = (
  nutriments?: Record<string, unknown> | null,
): ProductNutrients | null => {
  if (!nutriments) return null;

  const nutrients: ProductNutrients = {};
  for (const [key, sourceKeys] of SOURCE_KEYS) {
    const value = sourceKeys
      .map((sourceKey) => toFiniteNumber(nutriments[sourceKey]))
      .find((candidate) => candidate !== undefined);
    if (value !== undefined) nutrients[key] = value;
  }

  return Object.keys(nutrients).length > 0 ? nutrients : null;
};

/** Produits sans aucune valeur : les saisies existantes restent intactes. */
export const WITHOUT_NUTRIENTS: Prisma.ProductWhereInput = {
  OR: [
    { nutrients: { equals: Prisma.AnyNull } },
    { nutrients: { equals: {} } },
  ],
};
