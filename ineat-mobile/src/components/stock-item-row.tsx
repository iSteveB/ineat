import type { ReactElement } from 'react';
import { Image, Text, View } from 'react-native';

import { NutriScore } from '@/components/nutri-score';
import {
  formatStockQuantity,
  getExpiry,
  getStorages,
  NO_STORAGE_LABEL,
} from '@/lib/stock';
import type { Expiry, ExpiryLevel, StockItem } from '@/lib/stock';

interface StockItemRowProps {
  item: StockItem;
  now: Date;
}

const EXPIRY_CLASS_NAMES: Record<
  ExpiryLevel,
  { container: string; text: string }
> = {
  EXPIRED: { container: 'bg-danger-600', text: 'text-surface' },
  CRITICAL: { container: 'bg-danger-50', text: 'text-danger-700' },
  WARNING: { container: 'bg-warning-50', text: 'text-warning-700' },
  GOOD: { container: 'bg-success-50', text: 'text-success-700' },
  NONE: { container: 'bg-neutral-50', text: 'text-neutral-600' },
};

/** Un produit du stock. */
export function StockItemRow({ item, now }: StockItemRowProps): ReactElement {
  const { name, brand, imageUrl, nutriscore } = item.product;
  const expiry: Expiry | null = getExpiry(item, now);
  const details: string = [
    formatStockQuantity(item),
    ...getStorages(item).filter(
      (storage: string): boolean => storage !== NO_STORAGE_LABEL,
    ),
    brand,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View
      accessible
      accessibilityLabel={[
        name,
        details,
        expiry && `péremption : ${expiry.label}`,
        nutriscore && `Nutri-Score ${nutriscore}`,
        item.isFavorite && 'favori',
      ]
        .filter(Boolean)
        .join(', ')}
      className="flex-row items-center gap-3 rounded-lg border border-neutral-200 bg-surface p-3"
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          className="size-14 rounded-md bg-surface"
        />
      ) : (
        <View className="size-14 items-center justify-center rounded-md bg-brand-50">
          <Text className="font-sans-bold text-xl text-brand-800">
            {name.trim().charAt(0).toUpperCase()}
          </Text>
        </View>
      )}

      <View className="flex-1 gap-0.5">
        <Text
          numberOfLines={2}
          className="font-sans-medium text-base text-neutral-900"
        >
          {name}
          {item.isFavorite && <Text className="text-danger-600"> ♥</Text>}
        </Text>
        <Text numberOfLines={2} className="font-sans text-sm text-neutral-600">
          {details}
        </Text>
      </View>

      <View className="items-end gap-1.5">
        {expiry !== null && (
          <View
            className={`rounded-full px-2.5 py-1 ${EXPIRY_CLASS_NAMES[expiry.level].container}`}
          >
            <Text
              className={`font-sans-medium text-sm ${EXPIRY_CLASS_NAMES[expiry.level].text}`}
            >
              {expiry.label}
            </Text>
          </View>
        )}
        {nutriscore ? <NutriScore score={nutriscore} /> : null}
      </View>
    </View>
  );
}
