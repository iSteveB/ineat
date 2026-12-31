import { z } from 'zod';

import { fetchApi } from '@/lib/api';
import { plural } from '@/lib/format';

const GENERATION_TIMEOUT_MS = 60_000;
// L'enregistrement attend aussi la création de la photo.
const SAVE_TIMEOUT_MS = 90_000;

const RECIPE_TYPES = ['STARTER', 'MAIN', 'DESSERT'] as const;
export type RecipeType = (typeof RECIPE_TYPES)[number];

const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;
export type RecipeDifficulty = (typeof DIFFICULTIES)[number];

const INGREDIENT_SOURCES = ['INVENTORY', 'BASIC', 'MISSING'] as const;
export type IngredientSource = (typeof INGREDIENT_SOURCES)[number];

/** Avec le stock seulement, ou avec quelques achats en plus. */
export type RecipeMode = 'STRICT' | 'FLEXIBLE';

export const RECIPE_TYPE_LABELS: Record<RecipeType, string> = {
  STARTER: 'Entrée',
  MAIN: 'Plat',
  DESSERT: 'Dessert',
};

export const DIFFICULTY_LABELS: Record<RecipeDifficulty, string> = {
  EASY: 'Facile',
  MEDIUM: 'Moyen',
  HARD: 'Difficile',
};

/** Nombre de produits en stock demandé par le backend pour chaque mode. */
export const MIN_STOCK: Record<RecipeMode, number> = {
  STRICT: 5,
  FLEXIBLE: 2,
};

export const MAX_SERVINGS = 20;
export const MAX_EXTRA_INGREDIENTS = 5;

/** Proposition de l'IA : renvoyée telle quelle au backend pour la garder. */
const GeneratedRecipeSchema = z.object({
  clientId: z.string(),
  type: z.enum(RECIPE_TYPES),
  name: z.string(),
  description: z.string().nullish(),
  preparationTime: z.number().nullish(),
  cookingTime: z.number().nullish(),
  servings: z.number(),
  difficulty: z.enum(DIFFICULTIES),
  ingredients: z.array(
    z.object({
      name: z.string(),
      quantity: z.number().nullish(),
      unit: z.string().nullish(),
      source: z.enum(INGREDIENT_SOURCES),
      productId: z.string().nullish(),
    }),
  ),
  basicIngredients: z.array(z.string()),
  missingIngredients: z.array(z.string()),
  steps: z.array(z.string()),
});
export type GeneratedRecipe = z.infer<typeof GeneratedRecipeSchema>;

const RecipeIngredientSchema = z.object({
  id: z.string(),
  name: z.string(),
  quantity: z.number().nullish(),
  unit: z.string().nullish(),
  source: z.enum(INGREDIENT_SOURCES),
});
export type RecipeIngredient = z.infer<typeof RecipeIngredientSchema>;

const SavedRecipeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullish(),
  type: z.enum(RECIPE_TYPES),
  totalTime: z.number(),
  servings: z.number(),
  difficulty: z.enum(DIFFICULTIES),
  imageUrl: z.string().nullish(),
  steps: z.array(z.string()),
  doneAt: z.string().nullish(),
  isFavorite: z.boolean(),
  ingredients: z.array(RecipeIngredientSchema),
});
export type SavedRecipe = z.infer<typeof SavedRecipeSchema>;

const SavedRecipeResponseSchema = z.object({ data: SavedRecipeSchema });

const UsedItemSchema = z.object({
  inventoryItemId: z.string(),
  name: z.string(),
});
/** Un achat du stock que la recette a pu utiliser. */
export type UsedItem = z.infer<typeof UsedItemSchema>;

export interface RecipeRequest {
  types: RecipeType[];
  servings: number;
  mode: RecipeMode;
  extraIngredientLimit?: number;
}

export const generateRecipes = async (
  request: RecipeRequest,
): Promise<GeneratedRecipe[]> => {
  const { data } = await fetchApi(
    z.object({ data: z.object({ recipes: z.array(GeneratedRecipeSchema) }) }),
    '/recipes/generate',
    { method: 'POST', body: JSON.stringify(request) },
    GENERATION_TIMEOUT_MS,
  );
  return data.recipes;
};

/** Sans danger si on recommence : la même proposition n'est gardée qu'une fois. */
export const saveRecipe = async (
  recipe: GeneratedRecipe,
): Promise<SavedRecipe> =>
  (
    await fetchApi(
      SavedRecipeResponseSchema,
      '/recipes',
      { method: 'POST', body: JSON.stringify({ recipe }) },
      SAVE_TIMEOUT_MS,
    )
  ).data;

export const listRecipes = async (): Promise<SavedRecipe[]> =>
  (await fetchApi(z.object({ data: z.array(SavedRecipeSchema) }), '/recipes'))
    .data;

export const getRecipe = async (id: string): Promise<SavedRecipe> =>
  (
    await fetchApi(
      SavedRecipeResponseSchema,
      `/recipes/${encodeURIComponent(id)}`,
    )
  ).data;

export const setRecipeFavorite = async (
  id: string,
  isFavorite: boolean,
): Promise<SavedRecipe> =>
  (
    await fetchApi(SavedRecipeResponseSchema, `/recipes/${id}/favorite`, {
      method: 'PATCH',
      body: JSON.stringify({ isFavorite }),
    })
  ).data;

/** Les achats du stock à proposer au retrait une fois la recette cuisinée. */
export const listUsedItems = async (recipeId: string): Promise<UsedItem[]> =>
  (
    await fetchApi(
      z.object({ data: z.object({ items: z.array(UsedItemSchema) }) }),
      `/recipes/${recipeId}/completion-preview`,
    )
  ).data.items;

export interface CompletedRecipe {
  recipe: SavedRecipe;
  removedItems: UsedItem[];
}

export const completeRecipe = async (
  recipeId: string,
  inventoryItemIds: string[],
): Promise<CompletedRecipe> =>
  (
    await fetchApi(
      z.object({
        data: z.object({
          recipe: SavedRecipeSchema,
          removedItems: z.array(UsedItemSchema),
        }),
      }),
      `/recipes/${recipeId}/complete`,
      {
        method: 'POST',
        body: JSON.stringify({ confirm: true, inventoryItemIds }),
      },
    )
  ).data;

export const formatServings = (servings: number): string =>
  `${servings} ${plural(servings, 'personne', 'personnes')}`;
