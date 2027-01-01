import ChefHat from 'lucide-react-native/icons/chef-hat';
import Sparkles from 'lucide-react-native/icons/sparkles';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ErrorNotice } from '@/components/error-notice';
import { FilterChip } from '@/components/filter-chip';
import { GeneratedRecipeCard } from '@/components/generated-recipe-card';
import { useNavigationBarSpace } from '@/components/navigation-bar';
import { useProfile } from '@/components/profile-provider';
import { RecipeCard } from '@/components/recipe-card';
import { RecipeGenerator } from '@/components/recipe-generator';
import { SuccessNotice } from '@/components/success-notice';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import {
  generateRecipes,
  listRecipes,
  saveRecipe,
  setRecipeFavorite,
} from '@/lib/recipes';
import type {
  GeneratedRecipe,
  RecipeRequest,
  SavedRecipe,
} from '@/lib/recipes';
import { listStock } from '@/lib/stock';

type RecipeFilter = 'ALL' | 'FAVORITES' | 'PENDING' | 'DONE';

const FILTERS: {
  id: RecipeFilter;
  label: string;
  matches: (recipe: SavedRecipe) => boolean;
}[] = [
  { id: 'ALL', label: 'Toutes', matches: (): boolean => true },
  {
    id: 'FAVORITES',
    label: 'Favoris',
    matches: ({ isFavorite }: SavedRecipe): boolean => isFavorite,
  },
  {
    id: 'PENDING',
    label: 'À tester',
    matches: ({ doneAt }: SavedRecipe): boolean => !doneAt,
  },
  {
    id: 'DONE',
    label: 'Déjà cuisinées',
    matches: ({ doneAt }: SavedRecipe): boolean => Boolean(doneAt),
  },
];

const getEmptyLabel = (total: number, filter: RecipeFilter): string => {
  if (total === 0) {
    return 'Vos recettes préférées vous attendront ici. Trouvez des idées, puis ajoutez celles qui vous font envie.';
  }
  return filter === 'FAVORITES'
    ? 'Pas encore de favorites. Touchez le cœur d’une recette pour la retrouver ici.'
    : 'Aucune recette dans cette liste pour l’instant.';
};

export default function RecipesScreen(): ReactElement {
  const router = useRouter();
  const bottomSpace: number = useNavigationBarSpace();
  const { profile, refresh: refreshProfile } = useProfile();
  const [recipes, setRecipes] = useState<SavedRecipe[] | null>(null);
  const [stockCount, setStockCount] = useState<number | null>(null);
  const [ideas, setIdeas] = useState<GeneratedRecipe[]>([]);
  const [openedIdeaId, setOpenedIdeaId] = useState<string | null>(null);
  const [savingIdeaId, setSavingIdeaId] = useState<string | null>(null);
  const [savedRecipe, setSavedRecipe] = useState<SavedRecipe | null>(null);
  const [pendingFavoriteId, setPendingFavoriteId] = useState<string | null>(
    null,
  );
  const [filter, setFilter] = useState<RecipeFilter>('ALL');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ideasError, setIdeasError] = useState<string | null>(null);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);

  const canUseRecipes: boolean | undefined =
    profile?.capabilities.canUseRecipes;

  const loadData = useCallback(async (): Promise<void> => {
    if (canUseRecipes === false) return;
    const [, count] = await Promise.all([
      listRecipes().then(
        (list: SavedRecipe[]): void => {
          setRecipes(list);
          setLoadError(null);
        },
        (error: unknown): void => setLoadError(getErrorMessage(error)),
      ),
      listStock().then(
        ({ length }): number => length,
        (): null => null,
      ),
    ]);
    setStockCount(count);
  }, [canUseRecipes]);

  useFocusEffect(
    useCallback((): void => {
      void loadData();
    }, [loadData]),
  );

  const refresh = async (): Promise<void> => {
    setIsRefreshing(true);
    await Promise.all([loadData(), refreshProfile()]);
    setIsRefreshing(false);
  };

  const removeIdea = (clientId: string): void =>
    setIdeas((current: GeneratedRecipe[]): GeneratedRecipe[] =>
      current.filter(
        (idea: GeneratedRecipe): boolean => idea.clientId !== clientId,
      ),
    );

  const generate = async (request: RecipeRequest): Promise<void> => {
    setIsGenerating(true);
    setIdeasError(null);
    setSavedRecipe(null);
    try {
      const found: GeneratedRecipe[] = await generateRecipes(request);
      setIdeas(found);
      setOpenedIdeaId(found[0]?.clientId ?? null);
    } catch (error) {
      setIdeasError(getErrorMessage(error));
    } finally {
      setIsGenerating(false);
      // Le nombre de recherches restantes a pu changer.
      void refreshProfile();
    }
  };

  const save = async (idea: GeneratedRecipe): Promise<void> => {
    setSavingIdeaId(idea.clientId);
    setIdeasError(null);
    setSavedRecipe(null);
    try {
      setSavedRecipe(await saveRecipe(idea));
      removeIdea(idea.clientId);
    } catch (error) {
      setIdeasError(getErrorMessage(error));
    } finally {
      setSavingIdeaId(null);
      void loadData();
    }
  };

  const toggleFavorite = async (recipe: SavedRecipe): Promise<void> => {
    const replace = (updated: SavedRecipe): void =>
      setRecipes(
        (current: SavedRecipe[] | null): SavedRecipe[] | null =>
          current?.map((other: SavedRecipe): SavedRecipe =>
            other.id === updated.id ? updated : other,
          ) ?? null,
      );
    setPendingFavoriteId(recipe.id);
    setFavoriteError(null);
    replace({ ...recipe, isFavorite: !recipe.isFavorite });
    try {
      replace(await setRecipeFavorite(recipe.id, !recipe.isFavorite));
    } catch (error) {
      replace(recipe);
      setFavoriteError(getErrorMessage(error));
    } finally {
      setPendingFavoriteId(null);
    }
  };

  if (canUseRecipes === false) {
    return (
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerClassName="p-4"
        contentContainerStyle={{ paddingBottom: bottomSpace }}
      >
        <EmptyState
          icon={ChefHat}
          title="Recettes réservées Premium"
          description="Recevez des idées de repas qui utilisent d’abord les produits qui expirent bientôt. Inclus avec Premium."
        >
          <Button
            label="Découvrir Premium"
            icon={Sparkles}
            onPress={(): void => router.push('/parametres/abonnement')}
            className="mt-2"
          />
        </EmptyState>
      </ScrollView>
    );
  }

  const remaining: number =
    profile?.capabilities.aiRecipeGenerationRemaining ?? 0;
  const allRecipes: SavedRecipe[] = recipes ?? [];
  const visibleRecipes: SavedRecipe[] = allRecipes.filter(
    FILTERS.find(({ id }): boolean => id === filter)?.matches ??
      ((): boolean => true),
  );

  // Un élément et non un composant : sinon le formulaire perdrait ses choix.
  const header: ReactElement = (
    <View className="gap-6 pb-4">
      <View className="items-start gap-3">
        <View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Recettes
          </Text>
          <Text className="font-sans text-sm text-neutral-600">
            Des idées de repas à partir de ce que vous avez déjà.
          </Text>
        </View>
        {profile !== null && (
          <View className="flex-row items-center gap-1.5 rounded-full bg-accent-50 px-3 py-1">
            <Sparkles size={16} color={COLORS.accent800} />
            <Text className="font-sans-medium text-sm text-accent-800">
              {remaining > 0
                ? `Encore ${remaining} ${plural(remaining, 'recherche', 'recherches')} aujourd’hui`
                : 'Recherches du jour épuisées'}
            </Text>
          </View>
        )}
      </View>

      {profile !== null && (
        <RecipeGenerator
          // Suit le nombre de personnes choisi dans le profil.
          key={profile.defaultServings}
          profile={profile}
          stockCount={stockCount}
          isGenerating={isGenerating}
          onGenerate={(request: RecipeRequest): void => void generate(request)}
        />
      )}

      {ideasError !== null && <ErrorNotice message={ideasError} />}
      {savedRecipe !== null && (
        <SuccessNotice
          title="Recette ajoutée à vos recettes"
          description={
            savedRecipe.imageUrl
              ? 'Avec sa photo, prête à être cuisinée.'
              : 'La photo n’a pas pu être créée, mais la recette est bien là.'
          }
        />
      )}

      {ideas.length > 0 && (
        <View className="gap-4">
          <Text accessibilityRole="header" className="type-h2 text-neutral-900">
            Propositions
          </Text>
          {ideas.map((idea: GeneratedRecipe): ReactElement => (
            <GeneratedRecipeCard
              key={idea.clientId}
              recipe={idea}
              isOpen={openedIdeaId === idea.clientId}
              isSaving={savingIdeaId === idea.clientId}
              isDisabled={savingIdeaId !== null || isGenerating}
              onToggle={(): void =>
                setOpenedIdeaId(
                  openedIdeaId === idea.clientId ? null : idea.clientId,
                )
              }
              onSave={(): void => void save(idea)}
              onDismiss={(): void => removeIdea(idea.clientId)}
            />
          ))}
        </View>
      )}

      <View className="gap-3">
        <Text accessibilityRole="header" className="type-h2 text-neutral-900">
          Mes recettes
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mx-4 grow-0"
          contentContainerClassName="px-4 py-1"
        >
          <View
            accessibilityLabel="Filtrer mes recettes"
            accessibilityRole="radiogroup"
            className="flex-row gap-2"
          >
            {FILTERS.map(({ id, label }): ReactElement => (
              <FilterChip
                key={id}
                label={label}
                isActive={filter === id}
                onPress={(): void => setFilter(id)}
              />
            ))}
          </View>
        </ScrollView>
        {favoriteError !== null && <ErrorNotice message={favoriteError} />}
        {loadError !== null && (
          <ErrorNotice
            message={loadError}
            onRetry={(): void => {
              setLoadError(null);
              void refresh();
            }}
          />
        )}
      </View>
    </View>
  );

  const renderEmpty = (): ReactElement | undefined => {
    if (recipes === null) {
      return loadError === null ? (
        <ActivityIndicator
          size="large"
          color={COLORS.accent600}
          className="py-8"
        />
      ) : undefined;
    }
    return (
      <View className="card p-6">
        <Text className="font-sans text-base text-neutral-700">
          {getEmptyLabel(recipes.length, filter)}
        </Text>
      </View>
    );
  };

  return (
    <FlatList<SavedRecipe>
      data={visibleRecipes}
      keyExtractor={({ id }: SavedRecipe): string => id}
      onRefresh={(): void => void refresh()}
      refreshing={isRefreshing}
      className="flex-1 bg-canvas"
      contentContainerStyle={{ padding: 16, paddingBottom: bottomSpace }}
      ListHeaderComponent={header}
      ListEmptyComponent={renderEmpty()}
      renderItem={({ item }: { item: SavedRecipe }): ReactElement => (
        <View className="pb-4">
          <RecipeCard
            recipe={item}
            isFavoritePending={pendingFavoriteId !== null}
            onOpen={(): void =>
              router.push({
                pathname: '/recette/[id]',
                params: { id: item.id },
              })
            }
            onToggleFavorite={(): void => void toggleFavorite(item)}
          />
        </View>
      )}
    />
  );
}
