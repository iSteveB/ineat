import { z } from 'zod';

import { fetchApi } from '@/lib/api';
import { toStorageLabel } from '@/lib/storage-locations';

/** Un produit absent de notre base est cherché en ligne, ce qui est plus long. */
const LOOKUP_TIMEOUT_MS = 30_000;

export const UNIT_TYPES = ['UNIT', 'KG', 'G', 'L', 'ML'] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

const ScannedProductSchema = z.object({
  barcode: z.string(),
  /** Le produit a déjà sa fiche : nom, unité et catégorie sont fixés. */
  isKnown: z.boolean(),
  name: z.string().nullable(),
  brand: z.string().nullable(),
  imageUrl: z.string().nullable(),
  unitType: z.enum(UNIT_TYPES),
  category: z.string().nullable(),
  storageLocation: z.string().transform(toStorageLabel).nullable(),
  nutriscore: z.string().nullable(),
  ecoscore: z.string().nullable(),
  novascore: z.string().nullable(),
  ingredients: z.string().nullable(),
  nutrients: z.record(z.number()).nullable(),
});
export type ScannedProduct = z.infer<typeof ScannedProductSchema>;

/** `null` quand le code-barres est inconnu. */
export const findProductByBarcode = async (
  barcode: string,
): Promise<ScannedProduct | null> => {
  const { product } = await fetchApi(
    z.object({ product: ScannedProductSchema.nullable() }),
    `/products/barcode/${barcode}`,
    undefined,
    LOOKUP_TIMEOUT_MS,
  );
  return product;
};

/** Fiche à remplir pour un produit que personne n'a encore ajouté. */
export const createBlankProduct = (barcode: string): ScannedProduct => ({
  barcode,
  isKnown: false,
  name: null,
  brand: null,
  imageUrl: null,
  unitType: 'UNIT',
  category: null,
  storageLocation: null,
  nutriscore: null,
  ecoscore: null,
  novascore: null,
  ingredients: null,
  nutrients: null,
});

/** Le dernier chiffre d'un code-barres se calcule à partir des autres. */
const hasValidCheckDigit = (barcode: string): boolean => {
  const digits: number[] = [...barcode].map(Number).reverse();
  const sum: number = digits.reduce(
    (total: number, digit: number, index: number): number =>
      total + digit * (index % 2 === 0 ? 1 : 3),
    0,
  );
  return sum % 10 === 0;
};

/** Message à afficher, ou `null` quand le code peut être cherché. */
export const getBarcodeError = (barcode: string): string | null => {
  if (!/^\d+$/.test(barcode)) return 'Saisissez uniquement des chiffres.';
  if (![8, 12, 13].includes(barcode.length)) {
    return 'Un code-barres compte 8 ou 13 chiffres.';
  }
  return hasValidCheckDigit(barcode)
    ? null
    : 'Ce code-barres semble incorrect. Vérifiez les chiffres.';
};

export interface NewStockItem {
  name: string;
  brand: string | null;
  category: string;
  quantity: number;
  unitType: UnitType;
  /** Dates au format AAAA-MM-JJ. Sans péremption, InEat en estime une. */
  purchaseDate: string;
  expiryDate: string | null;
  purchasePrice: number | null;
  storageLocation: string | null;
  notes: string;
}

export interface AddedItem {
  name: string;
  expiryDate: string | null;
  isExpiryEstimated: boolean;
}

const AddedItemSchema = z.object({
  data: z.object({
    item: z.object({
      name: z.string(),
      expiryDate: z.string().nullish(),
      expiryDateSource: z.string().nullish(),
    }),
  }),
});

/** Retire les champs vides, que le backend refuse. */
const withoutEmpty = <Value>(
  values: Record<string, Value>,
): Record<string, Value> =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([, value]: [string, Value]): boolean => value !== null && value !== '',
    ),
  );

export const addScannedProduct = async (
  product: ScannedProduct,
  item: NewStockItem,
): Promise<AddedItem> => {
  const { data } = await fetchApi(AddedItemSchema, '/inventory/products', {
    method: 'POST',
    body: JSON.stringify(
      withoutEmpty({
        ...item,
        barcode: product.barcode,
        imageUrl: product.imageUrl,
        nutriscore: product.nutriscore,
        ecoscore: product.ecoscore,
        novascore: product.novascore,
        ingredients: product.ingredients,
        nutrients: product.nutrients,
      }),
    ),
  });
  return {
    name: data.item.name,
    expiryDate: data.item.expiryDate ?? null,
    isExpiryEstimated: data.item.expiryDateSource === 'ESTIMATED',
  };
};
