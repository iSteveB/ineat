import { z } from 'zod';

import { fetchApi } from '@/lib/api';
import { toLocalDate } from '@/lib/format';
import { toStorageLabel } from '@/lib/storage-locations';

const DAY_MS = 24 * 60 * 60 * 1000;
const PRODUCE_CATEGORY = 'fruits-et-legumes';

export const NO_STORAGE_LABEL = 'Sans rangement';

const StorageSchema = z.string().transform(toStorageLabel).nullish();

/** Un produit du stock ; ses achats successifs sont ses « lots ». */
const StockItemSchema = z.object({
  id: z.string(),
  quantity: z.number(),
  expiryDate: z.string().nullish(),
  storageLocation: StorageSchema,
  isFavorite: z.boolean(),
  lots: z.array(z.object({ id: z.string(), storageLocation: StorageSchema })),
  product: z.object({
    name: z.string(),
    brand: z.string().nullish(),
    unitType: z.string(),
    nutriscore: z.string().nullish(),
    imageUrl: z.string().nullish(),
    category: z.object({ slug: z.string() }).nullish(),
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

/** Péremption en jours calendaires ; `null` quand il n'y a rien à dire. */
export const getExpiry = (item: StockItem, now: Date): Expiry | null => {
  if (!item.expiryDate) {
    return item.product.category?.slug === PRODUCE_CATEGORY
      ? { level: 'NONE', label: 'Selon maturité' }
      : null;
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // L'arrondi absorbe l'heure perdue ou gagnée aux changements d'heure.
  const days: number = Math.round(
    (toLocalDate(item.expiryDate).getTime() - today.getTime()) / DAY_MS,
  );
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

export const formatStockQuantity = ({
  quantity,
  product,
}: StockItem): string => {
  const value: string = String(Math.round(quantity * 100) / 100).replace(
    '.',
    ',',
  );
  const unit: string =
    UNIT_LABELS.get(product.unitType) ?? (quantity > 1 ? 'unités' : 'unité');
  return `${value} ${unit}`;
};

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
