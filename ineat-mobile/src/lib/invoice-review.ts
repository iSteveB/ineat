import { z } from 'zod';

import { ApiForbiddenError, fetchApi, requestApi } from '@/lib/api';
import { toStorageLabel } from '@/lib/storage-locations';

const RELIABLE_CONFIDENCE = 0.75;
const VALIDATION_TIMEOUT_MS = 30_000;

export const PRODUCT_FORMS = ['FRESH', 'BULK', 'PACKAGED'] as const;
export type ProductForm = (typeof PRODUCT_FORMS)[number];

const InvoiceItemSchema = z.object({
  id: z.string(),
  productId: z.string().nullish(),
  detectedName: z.string(),
  quantity: z.number(),
  unitPrice: z.number().nullish(),
  totalPrice: z.number().nullish(),
  confidence: z.number(),
  validated: z.boolean(),
  productForm: z.string().nullish(),
  productFormConfirmed: z.boolean().nullish(),
  category: z.string().nullish(),
  storageLocation: z.string().transform(toStorageLabel).nullish(),
  expiryDate: z.string().nullish(),
  expiryDateSource: z.string().nullish(),
  product: z.object({ name: z.string() }).nullish(),
  externalProductStatus: z.string().nullish(),
  externalProductData: z
    .object({
      name: z.string().nullish(),
      brand: z.string().nullish(),
      imageUrl: z.string().nullish(),
    })
    .nullish(),
});
export type InvoiceItem = z.infer<typeof InvoiceItemSchema>;

const InvoiceSchema = z.object({
  id: z.string(),
  processingStage: z.string(),
  merchantName: z.string().nullish(),
  purchaseDate: z.string().nullish(),
  items: z.array(InvoiceItemSchema),
});
export type Invoice = z.infer<typeof InvoiceSchema>;

const PendingInvoiceSchema = z.object({
  id: z.string(),
  merchantName: z.string().nullable(),
  purchaseDate: z.string().nullable(),
  createdAt: z.string(),
  pendingItemCount: z.number(),
});
export type PendingInvoice = z.infer<typeof PendingInvoiceSchema>;

const CategorySchema = z.object({ slug: z.string(), name: z.string() });
export type Category = z.infer<typeof CategorySchema>;

const ValidationResultSchema = z.object({ inventoryItemCount: z.number() });

/**
 * Nom de la fiche produit, commune à tous les utilisateurs. Quand elle existe,
 * c'est lui qui apparaît dans le stock, pas celui de la facture.
 */
export const getCatalogName = (item: InvoiceItem): string | null =>
  item.externalProductData?.name?.trim() || item.product?.name || null;

export interface InvoiceItemChanges {
  detectedName?: string;
  storageLocation?: string;
  /** Date au format AAAA-MM-JJ, ou `null` pour la retirer. */
  expiryDate?: string | null;
  quantity?: number;
  unitPrice?: number;
  totalPrice?: number;
  productForm?: ProductForm;
  category?: string;
}

/**
 * Les factures sont réservées à Premium : sans lui, il n'y a rien à ranger.
 * `canImport` est indéfini tant que le profil n'a pas été lu.
 */
export const listPendingInvoices = async (
  canImport: boolean | undefined,
): Promise<PendingInvoice[]> => {
  if (canImport === false) return [];
  try {
    return await fetchApi(z.array(PendingInvoiceSchema), '/invoices/pending');
  } catch (error) {
    if (error instanceof ApiForbiddenError) return [];
    throw error;
  }
};

export const getInvoice = (id: string): Promise<Invoice> =>
  fetchApi(InvoiceSchema, `/invoices/${id}`);

export const listCategories = (): Promise<Category[]> =>
  fetchApi(z.array(CategorySchema), '/products/categories');

export const updateInvoiceItem = async (
  invoiceId: string,
  itemId: string,
  changes: InvoiceItemChanges,
): Promise<void> => {
  await requestApi(`/invoices/${invoiceId}/items/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
};

export const retryProductSearch = async (
  invoiceId: string,
  itemId: string,
): Promise<InvoiceItem> =>
  fetchApi(
    InvoiceItemSchema,
    `/invoices/${invoiceId}/items/${itemId}/retry-openfoodfacts`,
    { method: 'POST' },
    VALIDATION_TIMEOUT_MS,
  );

/** Clôt la facture sans ajouter au stock les lignes qui restent. */
export const dismissInvoice = async (invoiceId: string): Promise<void> => {
  await requestApi(`/invoices/${invoiceId}/dismiss`, { method: 'POST' });
};

/** Ajoute les lignes choisies au stock et renvoie le nombre de produits. */
export const addItemsToStock = async (
  invoiceId: string,
  invoiceItemIds: string[],
): Promise<number> => {
  const { inventoryItemCount } = await fetchApi(
    ValidationResultSchema,
    `/invoices/${invoiceId}/validate`,
    { method: 'POST', body: JSON.stringify({ invoiceItemIds }) },
    VALIDATION_TIMEOUT_MS,
  );
  return inventoryItemCount;
};

/** Le produit n'est pas dans la base : il faut dire comment le créer. */
export const needsProductForm = (item: InvoiceItem): boolean =>
  !item.productId &&
  ['NOT_FOUND', 'SKIPPED', 'INCOMPLETE'].includes(
    item.externalProductStatus ?? '',
  );

/** Le backend refuse d'ajouter au stock un nouveau produit sans catégorie. */
export const needsCategory = (item: InvoiceItem): boolean =>
  !item.productId && !item.category;

export const hasSearchFailed = (item: InvoiceItem): boolean =>
  item.externalProductStatus === 'ERROR';

export const canBeAdded = (item: InvoiceItem): boolean =>
  !item.validated &&
  !hasSearchFailed(item) &&
  !needsCategory(item) &&
  (!needsProductForm(item) || item.productFormConfirmed === true);

/** Le drive facture 0 € les produits commandés mais non livrés. */
export const isLikelyUnavailable = (item: InvoiceItem): boolean =>
  item.totalPrice === 0;

export const needsReview = (item: InvoiceItem): boolean =>
  !canBeAdded(item) ||
  isLikelyUnavailable(item) ||
  item.confidence < RELIABLE_CONFIDENCE;

/** Change la quantité ; le total suit le prix unitaire quand il est connu. */
export const changeQuantity = (
  item: InvoiceItem,
  quantity: number,
): InvoiceItemChanges => {
  const unitPrice: number | null | undefined =
    item.unitPrice ??
    (typeof item.totalPrice === 'number' && item.quantity > 0
      ? Math.round((item.totalPrice / item.quantity) * 100) / 100
      : null);
  if (typeof unitPrice !== 'number') return { quantity };
  return {
    quantity,
    unitPrice,
    totalPrice: Math.round(quantity * unitPrice * 100) / 100,
  };
};
