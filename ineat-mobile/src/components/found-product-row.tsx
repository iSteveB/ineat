import ChevronRight from 'lucide-react-native/icons/chevron-right';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { NutriScore } from '@/components/nutri-score';
import { ProductImage } from '@/components/product-image';
import type { FoundProduct } from '@/lib/add-product';
import { COLORS } from '@/lib/colors';

interface FoundProductRowProps {
  product: FoundProduct;
  onPress: () => void;
}

/** Un résultat de recherche, à toucher pour l'ajouter au stock. */
export function FoundProductRow({
  product,
  onPress,
}: FoundProductRowProps): ReactElement {
  const { name, brand, imageUrl, nutriscore, category } = product;
  const details: string = [brand, category.name].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityLabel={[
        `Ajouter ${name}`,
        details,
        nutriscore && `Nutri-Score ${nutriscore}`,
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityRole="button"
      onPress={onPress}
      className="card flex-row items-center gap-3 p-3 active:bg-neutral-50"
    >
      <ProductImage imageUrl={imageUrl} categorySlug={category.slug} />
      <View className="flex-1">
        <Text
          numberOfLines={2}
          className="font-sans-medium text-base text-neutral-900"
        >
          {name}
        </Text>
        <Text numberOfLines={1} className="font-sans text-sm text-neutral-600">
          {details}
        </Text>
      </View>
      {nutriscore ? <NutriScore score={nutriscore} size="sm" /> : null}
      <ChevronRight size={20} color={COLORS.neutral500} />
    </Pressable>
  );
}
