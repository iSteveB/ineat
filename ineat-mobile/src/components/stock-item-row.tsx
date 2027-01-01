import Heart from 'lucide-react-native/icons/heart';
import StickyNote from 'lucide-react-native/icons/sticky-note';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ExpiryBadge } from '@/components/expiry-badge';
import { NutriScore } from '@/components/nutri-score';
import { ProductImage } from '@/components/product-image';
import { SelectionMark } from '@/components/selection-mark';
import { COLORS } from '@/lib/colors';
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
  /** Coché ou non pendant une sélection, absent le reste du temps. */
  isSelected?: boolean;
  onPress: () => void;
}

/** Un produit du stock, qui ouvre sa fiche ou se coche. */
export function StockItemRow({
  item,
  now,
  isSelected,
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
      accessibilityRole={isSelected === undefined ? 'button' : 'checkbox'}
      accessibilityState={
        isSelected === undefined ? undefined : { checked: isSelected }
      }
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
      className={`card flex-row items-center gap-3 p-3 active:bg-neutral-50 ${isSelected ? 'border-accent-600' : ''}`}
    >
      {isSelected !== undefined && <SelectionMark isSelected={isSelected} />}
      <ProductImage
        imageUrl={imageUrl}
        categorySlug={item.product.category?.slug}
      />

      <View className="flex-1">
        <View className="flex-row items-center gap-1.5">
          <Text
            numberOfLines={1}
            className="shrink font-sans-medium text-base text-neutral-900"
          >
            {name}
          </Text>
          {item.isFavorite && (
            <Heart size={16} color={COLORS.danger600} fill={COLORS.danger600} />
          )}
        </View>
        <Text numberOfLines={1} className="font-sans text-sm text-neutral-600">
          {details}
        </Text>
        {item.notes ? (
          <View className="mt-1 flex-row items-center gap-1">
            <StickyNote size={14} color={COLORS.neutral600} />
            <Text
              numberOfLines={1}
              className="shrink font-sans text-sm text-neutral-600"
            >
              {item.notes}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="items-end gap-1.5">
        {expiry !== null && <ExpiryBadge expiry={expiry} />}
        {nutriscore ? <NutriScore score={nutriscore} size="sm" /> : null}
      </View>
    </Pressable>
  );
}
