import { z } from 'zod';

import { fetchApi } from '@/lib/api';
import { suggestStorage, toStorageLabel } from '@/lib/storage-locations';

/** Un produit absent de notre base est cherché en ligne, ce qui est plus long. */
const LOOKUP_TIMEOUT_MS = 30_000;

export const UNIT_TYPES = ['UNIT', 'KG', 'G', 'L', 'ML'] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

const ProductDraftSchema = z.object({
  /** Connu seulement quand le produit vient de la recherche par nom. */
  id: z.string().nullable().default(null),
  barcode: z.string().nullable(),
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
export type ProductDraft = z.infer<typeof ProductDraftSchema>;

/** `null` quand le code-barres est inconnu. */
export const findProductByBarcode = async (
  barcode: string,
): Promise<ProductDraft | null> => {
  const { product } = await fetchApi(
    z.object({ product: ProductDraftSchema.nullable() }),
    `/products/barcode/${barcode}`,
    undefined,
    LOOKUP_TIMEOUT_MS,
  );
  return product;
};

/** Fiche à remplir pour un produit que personne n'a encore ajouté. */
export const createBlankProduct = (barcode: string | null): ProductDraft => ({
  id: null,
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

const SEARCH_LIMIT = 50;

const FoundProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  brand: z.string().nullish(),
  barcode: z.string().nullish(),
  imageUrl: z.string().nullish(),
  unitType: z.enum(UNIT_TYPES),
  nutriscore: z.string().nullish(),
  category: z.object({ slug: z.string(), name: z.string() }),
});
export type FoundProduct = z.infer<typeof FoundProductSchema>;

/** Produits déjà connus d'InEat, les plus proches de la recherche d'abord. */
export const searchProducts = (query: string): Promise<FoundProduct[]> =>
  fetchApi(
    z.array(FoundProductSchema),
    `/products/search?q=${encodeURIComponent(query)}&limit=${SEARCH_LIMIT}`,
  );

export const toProductDraft = (product: FoundProduct): ProductDraft => ({
  ...createBlankProduct(product.barcode ?? null),
  id: product.id,
  isKnown: true,
  name: product.name,
  brand: product.brand ?? null,
  imageUrl: product.imageUrl ?? null,
  unitType: product.unitType,
  category: product.category.slug,
  storageLocation: suggestStorage(product.category.slug),
  nutriscore: product.nutriscore ?? null,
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
const withoutEmpty = (values: object): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([, value]: [string, unknown]): boolean => value !== null && value !== '',
    ),
  );

export const addProduct = async (
  product: ProductDraft,
  item: NewStockItem,
): Promise<AddedItem> => {
  const { quantity, purchaseDate, expiryDate, purchasePrice } = item;
  const { storageLocation, notes } = item;
  const [path, values] =
    product.id === null
      ? [
          '/inventory/products',
          {
            ...item,
            barcode: product.barcode,
            imageUrl: product.imageUrl,
            nutriscore: product.nutriscore,
            ecoscore: product.ecoscore,
            novascore: product.novascore,
            ingredients: product.ingredients,
            nutrients: product.nutrients,
          },
        ]
      : [
          '/inventory/products/quick-add',
          {
            productId: product.id,
            quantity,
            purchaseDate,
            expiryDate,
            purchasePrice,
            storageLocation,
            notes,
          },
        ];
  const { data } = await fetchApi(AddedItemSchema, path, {
    method: 'POST',
    body: JSON.stringify(withoutEmpty(values)),
  });
  return {
    name: data.item.name,
    expiryDate: data.item.expiryDate ?? null,
    isExpiryEstimated: data.item.expiryDateSource === 'ESTIMATED',
  };
};
