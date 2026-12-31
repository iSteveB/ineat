import BookmarkPlus from 'lucide-react-native/icons/bookmark-plus';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import Clock from 'lucide-react-native/icons/clock';
import Gauge from 'lucide-react-native/icons/gauge';
import Users from 'lucide-react-native/icons/users';
import X from 'lucide-react-native/icons/x';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { RecipeSteps } from '@/components/recipe-steps';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import { DIFFICULTY_LABELS, RECIPE_TYPE_LABELS } from '@/lib/recipes';
import type { GeneratedRecipe } from '@/lib/recipes';

interface GeneratedRecipeCardProps {
  recipe: GeneratedRecipe;
  isOpen: boolean;
  isSaving: boolean;
  /** Vrai pendant l'enregistrement d'une proposition, celle-ci ou une autre. */
  isDisabled: boolean;
  onToggle: () => void;
  onSave: () => void;
  onDismiss: () => void;
}

function Stat({
  icon: Icon,
  label,
}: {
  icon: LucideIcon;
  label: string;
}): ReactElement {
  return (
    <View className="flex-row items-center gap-1">
      <Icon size={16} color={COLORS.neutral700} />
      <Text className="font-sans text-sm text-neutral-700">{label}</Text>
    </View>
  );
}

/** Une idée de l'IA, à garder ou à écarter. */
export function GeneratedRecipeCard({
  recipe,
  isOpen,
  isSaving,
  isDisabled,
  onToggle,
  onSave,
  onDismiss,
}: GeneratedRecipeCardProps): ReactElement {
  const missingCount: number = recipe.ingredients.filter(
    ({ source }): boolean => source === 'MISSING',
  ).length;
  const ToggleIcon: LucideIcon = isOpen ? ChevronUp : ChevronDown;

  return (
    <View className="card gap-3 p-4">
      <View className="flex-row flex-wrap items-center gap-2">
        <Badge label={RECIPE_TYPE_LABELS[recipe.type]} />
        {missingCount > 0 && (
          <Badge
            label={`${missingCount} ${plural(missingCount, 'ingrédient', 'ingrédients')} à acheter`}
            variant="warning"
          />
        )}
      </View>
      <Text accessibilityRole="header" className="type-h3 text-neutral-900">
        {recipe.name}
      </Text>
      {recipe.description ? (
        <Text className="font-sans text-sm text-neutral-700">
          {recipe.description}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-x-4 gap-y-1">
        <Stat
          icon={Clock}
          label={`${(recipe.preparationTime ?? 0) + (recipe.cookingTime ?? 0)} min`}
        />
        <Stat icon={Users} label={`${recipe.servings} pers.`} />
        <Stat icon={Gauge} label={DIFFICULTY_LABELS[recipe.difficulty]} />
      </View>

      <Pressable
        accessibilityLabel={`${isOpen ? 'Masquer' : 'Voir'} la recette, ${recipe.name}`}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        hitSlop={12}
        onPress={onToggle}
        className="flex-row items-center gap-1 self-start active:opacity-60"
      >
        <Text className="font-sans-medium text-sm text-accent-700">
          {isOpen ? 'Masquer la recette' : 'Voir la recette'}
        </Text>
        <ToggleIcon size={16} color={COLORS.accent700} />
      </Pressable>

      {isOpen && (
        <View className="gap-4">
          <View className="gap-2">
            <Text className="font-sans-medium text-sm text-neutral-900">
              Ingrédients
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {recipe.ingredients.map(
                ({ name, source }, index: number): ReactElement => (
                  <View
                    key={index}
                    className={`rounded-full px-2.5 py-0.5 ${
                      source === 'MISSING' ? 'bg-warning-50' : 'bg-neutral-100'
                    }`}
                  >
                    <Text
                      className={`font-sans text-sm ${
                        source === 'MISSING'
                          ? 'text-warning-700'
                          : 'text-neutral-800'
                      }`}
                    >
                      {name}
                      {source === 'MISSING' ? ' · à acheter' : ''}
                    </Text>
                  </View>
                ),
              )}
            </View>
          </View>
          <View className="gap-2">
            <Text className="font-sans-medium text-sm text-neutral-900">
              Préparation
            </Text>
            <RecipeSteps steps={recipe.steps} />
          </View>
        </View>
      )}

      <View className="mt-1 gap-2 border-t border-neutral-200 pt-3">
        <Button
          label={isSaving ? 'Ajout en cours…' : 'Ajouter à mes recettes'}
          icon={BookmarkPlus}
          isBusy={isSaving}
          isDisabled={isDisabled}
          onPress={onSave}
        />
        {isSaving ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-center font-sans text-sm text-neutral-600"
          >
            Sa photo se prépare aussi : cela peut prendre une minute.
          </Text>
        ) : (
          <Button
            label="Écarter"
            icon={X}
            variant="secondary"
            isDisabled={isDisabled}
            onPress={onDismiss}
          />
        )}
      </View>
    </View>
  );
}
