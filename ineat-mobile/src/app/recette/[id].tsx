import CircleCheck from 'lucide-react-native/icons/circle-check';
import Clock from 'lucide-react-native/icons/clock';
import Gauge from 'lucide-react-native/icons/gauge';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import Users from 'lucide-react-native/icons/users';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { FavoriteRecipeButton } from '@/components/favorite-recipe-button';
import { Pill } from '@/components/pill';
import { RecipeCompletion } from '@/components/recipe-completion';
import { RecipePhoto } from '@/components/recipe-photo';
import { RecipeSteps } from '@/components/recipe-steps';
import { SuccessNotice } from '@/components/success-notice';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import {
  completeRecipe,
  DIFFICULTY_LABELS,
  formatServings,
  getRecipe,
  listUsedItems,
  RECIPE_TYPE_LABELS,
  setRecipeFavorite,
} from '@/lib/recipes';
import type {
  IngredientSource,
  RecipeIngredient,
  SavedRecipe,
  UsedItem,
} from '@/lib/recipes';
import { formatNumber } from '@/lib/stock';

const GROUPS: { source: IngredientSource; title: string }[] = [
  { source: 'INVENTORY', title: 'Dans votre stock' },
  { source: 'BASIC', title: 'Basiques' },
  { source: 'MISSING', title: 'À acheter' },
];

const formatAmount = ({ quantity, unit }: RecipeIngredient): string =>
  [quantity ? formatNumber(quantity) : '', unit ?? '']
    .filter(Boolean)
    .join(' ');

const getRemovedLabel = (count: number): string => {
  if (count === 0) return 'Votre stock reste inchangé.';
  return count === 1
    ? '1 produit sauvé du gaspillage et retiré de votre stock.'
    : `${count} produits sauvés du gaspillage et retirés de votre stock.`;
};

function IngredientGroup({
  title,
  ingredients,
  isMissing,
}: {
  title: string;
  ingredients: RecipeIngredient[];
  isMissing: boolean;
}): ReactElement | null {
  if (ingredients.length === 0) return null;
  return (
    <View>
      <Text className="font-sans-medium text-sm text-neutral-600">{title}</Text>
      <View className="mt-2">
        {ingredients.map(
          (ingredient: RecipeIngredient, index: number): ReactElement => (
            <View
              key={ingredient.id}
              className={`flex-row justify-between gap-3 py-2 ${
                index > 0 ? 'border-t border-neutral-200' : ''
              }`}
            >
              <Text
                className={`flex-1 font-sans text-base ${
                  isMissing ? 'text-warning-700' : 'text-neutral-900'
                }`}
              >
                {ingredient.name}
              </Text>
              <Text className="font-sans text-base text-neutral-600">
                {formatAmount(ingredient)}
              </Text>
            </View>
          ),
        )}
      </View>
    </View>
  );
}

export default function RecipeScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [recipe, setRecipe] = useState<SavedRecipe | null>(null);
  // Présents pendant que l'utilisateur choisit ce qu'il a utilisé.
  const [usedItems, setUsedItems] = useState<UsedItem[] | null>(null);
  const [removedCount, setRemovedCount] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadRecipe = useCallback(async (): Promise<void> => {
    try {
      setRecipe(await getRecipe(id));
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [id]);

  useEffect((): void => {
    void loadRecipe();
  }, [loadRecipe]);

  const run = async (action: () => Promise<void>): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (actionError) {
      setError(getErrorMessage(actionError));
    } finally {
      setIsBusy(false);
    }
  };

  const toggleFavorite = (current: SavedRecipe): Promise<void> =>
    run(async (): Promise<void> => {
      setRecipe(await setRecipeFavorite(current.id, !current.isFavorite));
    });

  const askUsedItems = (current: SavedRecipe): Promise<void> =>
    run(async (): Promise<void> => {
      setUsedItems(await listUsedItems(current.id));
    });

  const complete = async (inventoryItemIds: string[]): Promise<void> => {
    const result = await completeRecipe(id, inventoryItemIds);
    setRecipe(result.recipe);
    setRemovedCount(result.removedItems.length);
    setUsedItems(null);
  };

  const renderRecipe = (current: SavedRecipe): ReactElement => {
    const isDone: boolean = Boolean(current.doneAt);
    const count: number = current.ingredients.length;
    return (
      <>
        <View className="card">
          <RecipePhoto imageUrl={current.imageUrl} />
          <View className="gap-3 p-4">
            <View className="flex-row flex-wrap gap-2">
              <Badge label={RECIPE_TYPE_LABELS[current.type]} />
              {isDone && (
                <Badge
                  label="Déjà cuisinée"
                  variant="success"
                  icon={CircleCheck}
                />
              )}
            </View>
            <Text
              accessibilityRole="header"
              className="type-h1 text-neutral-900"
            >
              {current.name}
            </Text>
            {current.description ? (
              <Text className="font-sans text-base text-neutral-700">
                {current.description}
              </Text>
            ) : null}
            <View className="flex-row flex-wrap gap-2">
              <Pill icon={Clock} label={`${current.totalTime} min`} />
              <Pill icon={Users} label={formatServings(current.servings)} />
              <Pill
                icon={Gauge}
                label={DIFFICULTY_LABELS[current.difficulty]}
              />
              <Pill
                icon={ShoppingBasket}
                label={`${count} ${plural(count, 'ingrédient', 'ingrédients')}`}
              />
            </View>
          </View>
          <FavoriteRecipeButton
            recipeName={current.name}
            isFavorite={current.isFavorite}
            isDisabled={isBusy}
            onPress={(): void => void toggleFavorite(current)}
          />
        </View>

        <WidgetCard title="Préparation">
          <RecipeSteps steps={current.steps} />
        </WidgetCard>

        <WidgetCard title="Ingrédients">
          <View className="gap-4">
            {GROUPS.map(({ source, title }): ReactElement => (
              <IngredientGroup
                key={source}
                title={title}
                isMissing={source === 'MISSING'}
                ingredients={current.ingredients.filter(
                  (ingredient: RecipeIngredient): boolean =>
                    ingredient.source === source,
                )}
              />
            ))}
          </View>
        </WidgetCard>

        {error !== null && <ErrorNotice message={error} />}
        {removedCount !== null && (
          <SuccessNotice
            title="Bon appétit !"
            description={getRemovedLabel(removedCount)}
          />
        )}
        <Button
          label={isDone ? 'Déjà cuisinée' : 'Je l’ai cuisinée'}
          icon={CircleCheck}
          isDisabled={isDone || isBusy}
          onPress={(): void => void askUsedItems(current)}
        />
      </>
    );
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <BackLink label="Mes recettes" />
        {recipe !== null && renderRecipe(recipe)}
        {recipe === null &&
          (error === null ? (
            <ActivityIndicator
              size="large"
              color={COLORS.accent600}
              className="py-16"
            />
          ) : (
            <ErrorNotice
              message={error}
              onRetry={(): void => {
                setError(null);
                void loadRecipe();
              }}
            />
          ))}
      </ScrollView>

      {usedItems !== null && (
        <RecipeCompletion
          items={usedItems}
          onClose={(): void => setUsedItems(null)}
          onConfirm={complete}
        />
      )}
    </View>
  );
}
