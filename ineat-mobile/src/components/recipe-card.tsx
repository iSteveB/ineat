import CircleCheck from 'lucide-react-native/icons/circle-check';
import Clock from 'lucide-react-native/icons/clock';
import Users from 'lucide-react-native/icons/users';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { FavoriteRecipeButton } from '@/components/favorite-recipe-button';
import { RecipePhoto } from '@/components/recipe-photo';
import { COLORS } from '@/lib/colors';
import { formatServings, RECIPE_TYPE_LABELS } from '@/lib/recipes';
import type { SavedRecipe } from '@/lib/recipes';

interface RecipeCardProps {
  recipe: SavedRecipe;
  isFavoritePending: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
}

/** Une recette enregistrée : toute la carte s'ouvre, sauf le cœur. */
export function RecipeCard({
  recipe,
  isFavoritePending,
  onOpen,
  onToggleFavorite,
}: RecipeCardProps): ReactElement {
  const isDone: boolean = Boolean(recipe.doneAt);
  const label: string = [
    recipe.name,
    RECIPE_TYPE_LABELS[recipe.type],
    `${recipe.totalTime} min`,
    formatServings(recipe.servings),
    ...(isDone ? ['déjà cuisinée'] : []),
  ].join(', ');

  return (
    // Le cœur reste à côté du lien : un lecteur d'écran atteint les deux.
    <View className="card">
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="link"
        onPress={onOpen}
        className="active:opacity-80"
      >
        <RecipePhoto imageUrl={recipe.imageUrl} />
        <View className="absolute left-3 top-3 flex-row items-center gap-1 rounded-full bg-surface px-2.5 py-0.5">
          <Clock size={16} color={COLORS.neutral900} />
          <Text className="font-sans-medium text-sm text-neutral-900">
            {recipe.totalTime} min
          </Text>
        </View>
        <View className="gap-2 p-4">
          <View className="flex-row flex-wrap items-center gap-2">
            <Badge label={RECIPE_TYPE_LABELS[recipe.type]} />
            {isDone && (
              <Badge
                label="Déjà cuisinée"
                variant="success"
                icon={CircleCheck}
              />
            )}
          </View>
          <Text className="type-h3 text-neutral-900">{recipe.name}</Text>
          <View className="flex-row items-center gap-1">
            <Users size={16} color={COLORS.neutral600} />
            <Text className="font-sans text-sm text-neutral-600">
              {formatServings(recipe.servings)}
            </Text>
          </View>
        </View>
      </Pressable>
      <FavoriteRecipeButton
        recipeName={recipe.name}
        isFavorite={recipe.isFavorite}
        isDisabled={isFavoritePending}
        onPress={onToggleFavorite}
      />
    </View>
  );
}
