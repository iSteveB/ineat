import type { StockItem } from '@/lib/stock';

export interface AverageScore {
  value: string;
  count: number;
}

/** De la moins bonne à la meilleure note. */
const LETTERS = ['E', 'D', 'C', 'B', 'A'];
const NOVA_GROUPS = ['GROUP_4', 'GROUP_3', 'GROUP_2', 'GROUP_1'];

/** Moyenne arrondie des produits notés ; `null` si aucun ne l'est. */
const getAverage = (
  scores: (string | null | undefined)[],
  scale: string[],
): AverageScore | null => {
  const ranks: number[] = scores
    .map((score): number => scale.indexOf(score ?? ''))
    .filter((rank: number): boolean => rank >= 0);
  if (ranks.length === 0) return null;
  const total: number = ranks.reduce(
    (sum: number, rank: number): number => sum + rank,
    0,
  );
  const value: string | undefined = scale[Math.round(total / ranks.length)];
  return value === undefined ? null : { value, count: ranks.length };
};

export interface StockScores {
  nutri: AverageScore | null;
  eco: AverageScore | null;
  nova: AverageScore | null;
}

export const getStockScores = (stock: StockItem[]): StockScores => ({
  nutri: getAverage(
    stock.map(({ product }: StockItem) => product.nutriscore),
    LETTERS,
  ),
  eco: getAverage(
    stock.map(({ product }: StockItem) => product.ecoscore),
    LETTERS,
  ),
  nova: getAverage(
    stock.map(({ product }: StockItem) => product.novascore),
    NOVA_GROUPS,
  ),
});
