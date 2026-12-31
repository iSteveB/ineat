import ChefHat from 'lucide-react-native/icons/chef-hat';
import type { ReactElement } from 'react';
import { Image, View } from 'react-native';

import { COLORS } from '@/lib/colors';

/** Photo en haut d'une carte, ou une toque quand la recette n'en a pas. */
export function RecipePhoto({
  imageUrl,
}: {
  imageUrl: string | null | undefined;
}): ReactElement {
  return (
    <View className="aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-t-[13px] bg-accent-50">
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          accessibilityIgnoresInvertColors
          resizeMode="cover"
          className="size-full"
        />
      ) : (
        <ChefHat size={48} color={COLORS.accent800} />
      )}
    </View>
  );
}
