import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { WidgetCard } from '@/components/widget-card';
import { formatNumber } from '@/lib/stock';
import type { Nutrients, StockItem } from '@/lib/stock';

interface NutrientRow {
  key: keyof Nutrients;
  label: string;
  unit: 'kcal' | 'g';
  /** Sous-ligne de l'étiquette (« dont sucres »). */
  isSubRow?: boolean;
}

interface FilledRow extends NutrientRow {
  value: number;
}

/** Dans l'ordre de l'étiquette réglementaire. */
const ROWS: NutrientRow[] = [
  { key: 'energy', label: 'Énergie', unit: 'kcal' },
  { key: 'fats', label: 'Matières grasses', unit: 'g' },
  {
    key: 'saturatedFats',
    label: 'dont acides gras saturés',
    unit: 'g',
    isSubRow: true,
  },
  { key: 'carbohydrates', label: 'Glucides', unit: 'g' },
  { key: 'sugars', label: 'dont sucres', unit: 'g', isSubRow: true },
  { key: 'fiber', label: 'Fibres', unit: 'g' },
  { key: 'proteins', label: 'Protéines', unit: 'g' },
  { key: 'salt', label: 'Sel', unit: 'g' },
];

/** Valeurs nutritionnelles du produit, absentes si rien n'est connu. */
export function NutritionCard({
  product,
}: {
  product: StockItem['product'];
}): ReactElement | null {
  const { nutrients, nutritionSource, nutritionSourceVersion } = product;
  const rows: FilledRow[] = ROWS.flatMap((row: NutrientRow): FilledRow[] => {
    const value: number | null | undefined = nutrients?.[row.key];
    return value === null || value === undefined ? [] : [{ ...row, value }];
  });
  if (rows.length === 0) return null;

  const reference: string = ['L', 'ML'].includes(product.unitType)
    ? '100 mL'
    : '100 g';

  return (
    <WidgetCard title="Valeurs nutritionnelles">
      <View className="flex-row justify-between border-b border-neutral-300 pb-2">
        <Text className="font-sans-medium text-sm text-neutral-600">
          Nutriment
        </Text>
        <Text className="font-sans-medium text-sm text-neutral-600">
          Pour {reference}
        </Text>
      </View>
      {rows.map(
        (
          { key, label, unit, isSubRow = false, value }: FilledRow,
          index: number,
        ): ReactElement => (
          <View
            key={key}
            accessible
            accessibilityLabel={`${label} : ${formatNumber(value)} ${unit}`}
            className={`flex-row items-center justify-between gap-3 py-2.5 ${
              index === 0 ? '' : 'border-t border-neutral-200'
            }`}
          >
            <Text
              className={
                isSubRow
                  ? 'flex-1 pl-4 font-sans text-sm text-neutral-600'
                  : 'flex-1 font-sans text-base text-neutral-900'
              }
            >
              {label}
            </Text>
            <Text
              className={
                isSubRow
                  ? 'font-sans text-sm text-neutral-600'
                  : 'font-sans-medium text-base text-neutral-900'
              }
            >
              {`${formatNumber(value)} ${unit}`}
            </Text>
          </View>
        ),
      )}
      {nutritionSource ? (
        <Text className="mt-3 font-sans text-xs text-neutral-600">
          {`Valeurs moyennes pour ${reference} · Source : ${nutritionSource}${
            nutritionSourceVersion ? ` (${nutritionSourceVersion})` : ''
          }`}
        </Text>
      ) : null}
    </WidgetCard>
  );
}
