import type { ReactElement } from 'react';
import { Image, Text, View } from 'react-native';

interface ProductImageProps {
  name: string;
  imageUrl: string | null | undefined;
  isLarge?: boolean;
}

/** Photo du produit, ou son initiale quand il n'en a pas. */
export function ProductImage({
  name,
  imageUrl,
  isLarge = false,
}: ProductImageProps): ReactElement {
  const size: string = isLarge ? 'size-28' : 'size-14';
  return imageUrl ? (
    <Image
      source={{ uri: imageUrl }}
      accessibilityIgnoresInvertColors
      resizeMode="contain"
      className={`rounded-md bg-surface ${size}`}
    />
  ) : (
    <View
      className={`items-center justify-center rounded-md bg-brand-50 ${size}`}
    >
      <Text
        className={`font-sans-bold text-brand-800 ${isLarge ? 'text-3xl' : 'text-xl'}`}
      >
        {name.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}
