import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ExpiryBadge } from '@/components/expiry-badge';
import { NutriScore } from '@/components/nutri-score';
import { ProductImage } from '@/components/product-image';
import {
  formatQuantity,
  getExpiry,
  getStorages,
  NO_STORAGE_LABEL,
} from '@/lib/stock';
import type { Expiry, StockItem } from '@/lib/stock';

interface StockItemRowProps {
  item: StockItem;
  now: Date;
  onPress: () => void;
}

/** Un produit du stock, qui ouvre sa fiche. */
export function StockItemRow({
  item,
  now,
  onPress,
}: StockItemRowProps): ReactElement {
  const { name, brand, imageUrl, nutriscore } = item.product;
  const expiry: Expiry | null = getExpiry(
    item.expiryDate,
    item.product.category?.slug,
    now,
  );
  const details: string = [
    formatQuantity(item.quantity, item.product.unitType),
    ...getStorages(item).filter(
      (storage: string): boolean => storage !== NO_STORAGE_LABEL,
    ),
    brand,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      accessibilityLabel={[
        name,
        details,
        expiry && `péremption : ${expiry.label}`,
        nutriscore && `Nutri-Score ${nutriscore}`,
        item.isFavorite && 'favori',
      ]
        .filter(Boolean)
        .join(', ')}
      className="flex-row items-center gap-3 rounded-lg border border-neutral-200 bg-surface p-3 active:bg-neutral-50"
    >
      <ProductImage name={name} imageUrl={imageUrl} />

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
        {expiry !== null && <ExpiryBadge expiry={expiry} />}
        {nutriscore ? <NutriScore score={nutriscore} /> : null}
      </View>
    </Pressable>
  );
}
