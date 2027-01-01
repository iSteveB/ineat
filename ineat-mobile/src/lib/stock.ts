import { z } from 'zod';

import { fetchApi, requestApi } from '@/lib/api';
import { toLocalDate } from '@/lib/format';
import { toStorageLabel } from '@/lib/storage-locations';

const DAY_MS = 24 * 60 * 60 * 1000;
const PRODUCE_CATEGORY = 'fruits-et-legumes';

export const NO_STORAGE_LABEL = 'Sans rangement';

const StorageSchema = z.string().transform(toStorageLabel).nullish();

// Une valeur illisible est ignorée, sans bloquer tout le stock.
const NutrientSchema = z.number().nullish().catch(null);
const NutrientsSchema = z
  .object({
    energy: NutrientSchema,
    fats: NutrientSchema,
    saturatedFats: NutrientSchema,
    carbohydrates: NutrientSchema,
    sugars: NutrientSchema,
    fiber: NutrientSchema,
    proteins: NutrientSchema,
    salt: NutrientSchema,
  })
  .nullish()
  .catch(null);
export type Nutrients = NonNullable<z.infer<typeof NutrientsSchema>>;

/** Un achat du produit, avec sa propre date et son propre rangement. */
const StockLotSchema = z.object({
  id: z.string(),
  quantity: z.number(),
  expiryDate: z.string().nullish(),
  expiryDateSource: z.string().nullish(),
  purchaseDate: z.string(),
  createdAt: z.string(),
  purchasePrice: z.number().nullish(),
  storageLocation: StorageSchema,
  notes: z.string().nullish(),
});
export type StockLot = z.infer<typeof StockLotSchema>;

const StockItemSchema = z.object({
  id: z.string(),
  quantity: z.number(),
  expiryDate: z.string().nullish(),
  storageLocation: StorageSchema,
  notes: z.string().nullish(),
  isFavorite: z.boolean(),
  // Absent de la liste des ajouts récents.
  lots: z.array(StockLotSchema).default([]),
  product: z.object({
    id: z.string(),
    name: z.string(),
    brand: z.string().nullish(),
    unitType: z.string(),
    nutriscore: z.string().nullish(),
    ecoscore: z.string().nullish(),
    novascore: z.string().nullish(),
    ingredients: z.string().nullish(),
    imageUrl: z.string().nullish(),
    nutrients: NutrientsSchema,
    nutritionSource: z.string().nullish(),
    nutritionSourceVersion: z.string().nullish(),
    category: z.object({ slug: z.string(), name: z.string() }).nullish(),
  }),
});
export type StockItem = z.infer<typeof StockItemSchema>;

export type ExpiryLevel = 'EXPIRED' | 'CRITICAL' | 'WARNING' | 'GOOD' | 'NONE';

export interface Expiry {
  level: ExpiryLevel;
  label: string;
}

/** Tout le stock, trié par le backend : ce qui périme en premier d'abord. */
export const listStock = (): Promise<StockItem[]> =>
  fetchApi(z.array(StockItemSchema), '/inventory');

/** Les cinq derniers achats ajoutés. */
export const listRecentItems = (): Promise<StockItem[]> =>
  fetchApi(z.array(StockItemSchema), '/inventory/recent?limit=5');

/** Les produits qui périment dans les 7 jours, sans ceux déjà expirés. */
export const listExpiringItems = (): Promise<StockItem[]> =>
  fetchApi(z.array(StockItemSchema), '/inventory?expiringWithinDays=7');

const StockStatsSchema = z.object({
  totalQuantity: z.number(),
  expiryBreakdown: z.object({
    critical: z.number(),
    warning: z.number(),
    expired: z.number(),
  }),
});
export type StockStats = z.infer<typeof StockStatsSchema>;

export const getStockStats = (): Promise<StockStats> =>
  fetchApi(StockStatsSchema, '/inventory/stats');

/** `null` quand le produit n'est plus dans le stock. */
export const getStockItem = async (
  productId: string,
): Promise<StockItem | null> => {
  const items: StockItem[] = await listStock();
  return (
    items.find(({ product }: StockItem): boolean => product.id === productId) ??
    null
  );
};

export interface StockLotChanges {
  quantity?: number;
  /** Date au format AAAA-MM-JJ, ou `null` pour la retirer. */
  expiryDate?: string | null;
  purchaseDate?: string;
  purchasePrice?: number;
  storageLocation?: string;
  notes?: string;
}

export const updateStockLot = async (
  lotId: string,
  changes: StockLotChanges,
): Promise<void> => {
  await requestApi(`/inventory/${lotId}`, {
    method: 'PUT',
    body: JSON.stringify(changes),
  });
};

export const removeStockLot = async (lotId: string): Promise<void> => {
  await requestApi(`/inventory/${lotId}`, { method: 'DELETE' });
};

/** Retire des produits entiers, avec tous leurs achats. */
export const removeStockItems = async (items: StockItem[]): Promise<void> => {
  const ids: string[] = items.flatMap(({ lots }: StockItem): string[] =>
    lots.map(({ id }: StockLot): string => id),
  );
  await requestApi('/inventory/bulk', {
    method: 'DELETE',
    body: JSON.stringify({ ids }),
  });
};

export const setFavorite = async (
  itemId: string,
  isFavorite: boolean,
): Promise<void> => {
  await requestApi(`/inventory/${itemId}/favorite`, {
    method: 'PATCH',
    body: JSON.stringify({ isFavorite }),
  });
};

/**
 * Retire une quantité du stock, en commençant par l'achat qui périme en
 * premier. Renvoie la quantité restante.
 */
export const consumeProduct = async (
  itemId: string,
  quantityConsumed: number,
): Promise<number> => {
  const { remainingQuantity } = await fetchApi(
    z.object({ remainingQuantity: z.number() }),
    `/inventory/${itemId}/consume`,
    { method: 'POST', body: JSON.stringify({ quantityConsumed }) },
  );
  return remainingQuantity;
};

/** Jours calendaires restants, négatif quand la date est passée. */
export const getDaysLeft = (expiryDate: string, now: Date): number => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // L'arrondi absorbe l'heure perdue ou gagnée aux changements d'heure.
  return Math.round(
    (toLocalDate(expiryDate).getTime() - today.getTime()) / DAY_MS,
  );
};

export const NO_EXPIRY: Expiry = { level: 'NONE', label: 'Pas de date' };

/** Péremption en jours calendaires ; `null` quand il n'y a rien à dire. */
export const getExpiry = (
  expiryDate: string | null | undefined,
  categorySlug: string | undefined,
  now: Date,
): Expiry | null => {
  if (!expiryDate) {
    return categorySlug === PRODUCE_CATEGORY
      ? { level: 'NONE', label: 'Selon maturité' }
      : null;
  }

  const days: number = getDaysLeft(expiryDate, now);
  if (days < 0) return { level: 'EXPIRED', label: 'Expiré' };

  const level: ExpiryLevel =
    days <= 2 ? 'CRITICAL' : days <= 5 ? 'WARNING' : 'GOOD';
  if (days === 0) return { level, label: 'Aujourd’hui' };
  if (days === 1) return { level, label: 'Demain' };
  if (days <= 30) return { level, label: `Dans ${days} jours` };
  if (days <= 365) {
    return { level, label: `Dans ${Math.round(days / 30.44)} mois` };
  }
  const years: number = Math.round(days / 365.25);
  return { level, label: `Dans ${years} ${years === 1 ? 'an' : 'ans'}` };
};

const UNIT_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['KG', 'kg'],
  ['G', 'g'],
  ['L', 'L'],
  ['ML', 'mL'],
]);

export const formatQuantity = (quantity: number, unitType: string): string => {
  const value: string = formatNumber(quantity);
  const unit: string =
    UNIT_LABELS.get(unitType) ?? (quantity >= 2 ? 'unités' : 'unité');
  return `${value} ${unit}`;
};

export const formatNumber = (value: number): string =>
  String(Math.round(value * 100) / 100).replace('.', ',');

/** Accepte « 0,5 » comme « 0.5 » ; `null` si ce n'est pas une quantité. */
export const parseQuantity = (value: string): number | null => {
  const normalized: string = value.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Number(normalized) > 0 ? Number(normalized) : null;
};

/** Nom court de l'unité, vide pour les produits comptés à la pièce. */
export const getUnitLabel = (unitType: string): string =>
  UNIT_LABELS.get(unitType) ?? '';

/** Tous les lieux du produit : deux lots peuvent être rangés séparément. */
export const getStorages = (item: StockItem): string[] => [
  ...new Set(
    item.lots.map(
      ({ storageLocation }): string => storageLocation || NO_STORAGE_LABEL,
    ),
  ),
];

const toSearchText = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe');

/** Recherche par nom ou marque, sans tenir compte des accents. */
export const matchesSearch = (item: StockItem, search: string): boolean => {
  const text: string = toSearchText(
    `${item.product.name} ${item.product.brand ?? ''}`,
  );
  return toSearchText(search)
    .split(/\s+/)
    .every((word: string): boolean => text.includes(word));
};

export type StockSort = 'EXPIRY' | 'RECENT' | 'NAME_ASC' | 'NAME_DESC';

/** Date du dernier achat ajouté ; les dates ISO se comparent comme du texte. */
const getLastAdded = ({ lots }: StockItem): string =>
  lots.reduce(
    (latest: string, { createdAt }: StockLot): string =>
      createdAt > latest ? createdAt : latest,
    '',
  );

const compareNames = (first: StockItem, second: StockItem): number =>
  first.product.name.localeCompare(second.product.name, 'fr', {
    numeric: true,
    sensitivity: 'base',
  });

/** Copie triée. Le backend range déjà le stock par date de péremption. */
export const sortStock = (items: StockItem[], sort: StockSort): StockItem[] => {
  if (sort === 'EXPIRY') return items;
  return [...items].sort((first: StockItem, second: StockItem): number => {
    if (sort === 'NAME_ASC') return compareNames(first, second);
    if (sort === 'NAME_DESC') return compareNames(second, first);
    return getLastAdded(second).localeCompare(getLastAdded(first));
  });
};
