import Package from 'lucide-react-native/icons/package';
import type { ReactElement } from 'react';
import { Image, View } from 'react-native';
import type { ImageSourcePropType } from 'react-native';

import produceImage from '@/assets/images/fruits-et-legumes.png';
import meatImage from '@/assets/images/viandes-et-poissons.png';
import { COLORS } from '@/lib/colors';

interface ProductImageProps {
  imageUrl: string | null | undefined;
  categorySlug?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const CATEGORY_IMAGES: ReadonlyMap<string, ImageSourcePropType> = new Map<
  string,
  ImageSourcePropType
>([
  ['fruits-et-legumes', produceImage],
  ['viandes-et-poissons', meatImage],
]);

const SIZES = {
  sm: { className: 'size-12 rounded-md', icon: 20 },
  md: { className: 'size-14 rounded-md', icon: 24 },
  lg: { className: 'size-28 rounded-lg', icon: 48 },
} as const;

/** Photo du produit, sinon l'illustration de sa catégorie, sinon un colis. */
export function ProductImage({
  imageUrl,
  categorySlug,
  size = 'md',
}: ProductImageProps): ReactElement {
  const { className, icon } = SIZES[size];
  const source: ImageSourcePropType | undefined = imageUrl
    ? { uri: imageUrl }
    : CATEGORY_IMAGES.get(categorySlug ?? '');

  return (
    <View
      className={`items-center justify-center overflow-hidden bg-brand-50 ${className}`}
    >
      {source === undefined ? (
        <Package size={icon} color={COLORS.brand800} />
      ) : (
        <Image
          source={source}
          accessibilityIgnoresInvertColors
          resizeMode="cover"
          className="size-full"
        />
      )}
    </View>
  );
}
