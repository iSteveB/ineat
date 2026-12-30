import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ExpiryBadge } from '@/components/expiry-badge';
import { NutriScore } from '@/components/nutri-score';
import { ProductImage } from '@/components/product-image';
import { formatQuantity, getExpiry, NO_EXPIRY } from '@/lib/stock';
import type { Expiry, StockItem } from '@/lib/stock';

interface ProductItemProps {
  item: StockItem;
  now: Date;
  showNutriscore?: boolean;
  isFirst: boolean;
  onPress: () => void;
}

/** Ligne d'un produit dans une carte de l'accueil. */
export function ProductItem({
  item,
  now,
  showNutriscore = false,
  isFirst,
  onPress,
}: ProductItemProps): ReactElement {
  const { product } = item;
  const expiry: Expiry =
    getExpiry(item.expiryDate, product.category?.slug, now) ?? NO_EXPIRY;
  const details: string = [
    formatQuantity(item.quantity, product.unitType),
    item.storageLocation,
    product.brand,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityLabel={[
        product.name,
        details,
        `péremption : ${expiry.label}`,
        showNutriscore &&
          product.nutriscore &&
          `Nutri-Score ${product.nutriscore}`,
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityRole="button"
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 active:opacity-60 ${
        isFirst ? '' : 'border-t border-neutral-200'
      }`}
    >
      <ProductImage
        imageUrl={product.imageUrl}
        categorySlug={product.category?.slug}
        size="sm"
      />
      <View className="flex-1">
        <Text
          numberOfLines={1}
          className="font-sans-medium text-base text-neutral-900"
        >
          {product.name}
        </Text>
        <Text numberOfLines={1} className="font-sans text-sm text-neutral-600">
          {details}
        </Text>
      </View>
      <View className="items-end gap-1.5">
        <ExpiryBadge expiry={expiry} />
        {showNutriscore && product.nutriscore ? (
          <NutriScore score={product.nutriscore} size="sm" />
        ) : null}
      </View>
    </Pressable>
  );
}
