import Heart from 'lucide-react-native/icons/heart';
import type { ReactElement } from 'react';
import { Pressable } from 'react-native';

import { COLORS } from '@/lib/colors';

interface FavoriteRecipeButtonProps {
  recipeName: string;
  isFavorite: boolean;
  isDisabled: boolean;
  onPress: () => void;
}

/** Cœur posé sur la photo d'une recette, en haut à droite. */
export function FavoriteRecipeButton({
  recipeName,
  isFavorite,
  isDisabled,
  onPress,
}: FavoriteRecipeButtonProps): ReactElement {
  return (
    <Pressable
      accessibilityLabel={`Favori : ${recipeName}`}
      accessibilityRole="switch"
      accessibilityState={{ checked: isFavorite, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className={`absolute right-3 top-3 size-11 items-center justify-center rounded-md border bg-surface shadow-xs active:bg-neutral-100 ${
        isFavorite ? 'border-danger-600' : 'border-neutral-300'
      }`}
    >
      <Heart
        size={20}
        color={COLORS.danger600}
        fill={isFavorite ? COLORS.danger600 : 'none'}
      />
    </Pressable>
  );
}
