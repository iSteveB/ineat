import { z } from 'zod';

import { fetchApi, requestApi } from '@/lib/api';

const PRIMARY_GOALS = [
  'REDUCE_WASTE',
  'SAVE_MONEY',
  'EAT_BETTER',
  'FIND_MEAL_IDEAS',
] as const;
export type PrimaryGoal = (typeof PRIMARY_GOALS)[number];

export const GOAL_LABELS: Record<PrimaryGoal, string> = {
  REDUCE_WASTE: 'Réduire le gaspillage',
  SAVE_MONEY: 'Économiser',
  EAT_BETTER: 'Mieux manger',
  FIND_MEAL_IDEAS: 'Trouver des idées de repas',
};
export const GOALS: readonly PrimaryGoal[] = PRIMARY_GOALS;

export const MAX_SERVINGS = 20;

const DietaryPreferencesSchema = z.object({
  allergens: z.array(z.string()).catch([]),
  diets: z.array(z.string()).catch([]),
});
export type DietaryPreferences = z.infer<typeof DietaryPreferencesSchema>;

const ProfileSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullish(),
  primaryGoal: z.enum(PRIMARY_GOALS).nullish().catch(null),
  defaultServings: z.number().catch(4),
  effectivePlan: z.enum(['FREE', 'PREMIUM']).catch('FREE'),
  subscriptionPlan: z.enum(['FREE', 'TRIAL', 'PREMIUM']).catch('FREE'),
  subscriptionStatus: z
    .enum(['ACTIVE', 'EXPIRED', 'CANCELLED'])
    .catch('ACTIVE'),
  billingInterval: z.enum(['MONTHLY', 'YEARLY']).nullish().catch(null),
  /** Où l'abonnement a été pris, donc où il se gère. */
  subscriptionProvider: z
    .enum(['STRIPE', 'APP_STORE', 'PLAY_STORE', 'TEST_STORE'])
    .nullish()
    .catch(null),
  trialEndsAt: z.string().nullish(),
  trialUsedAt: z.string().nullish(),
  currentPeriodEndsAt: z.string().nullish(),
  /** `null` tant que « Faisons connaissance » n'a été ni rempli ni passé. */
  profileOnboardingCompletedAt: z.string().nullish(),
  preferences: DietaryPreferencesSchema.catch({ allergens: [], diets: [] }),
  capabilities: z.object({
    inventoryLimit: z.number(),
    canImportDrive: z.boolean(),
    driveImportsRemaining: z.number(),
    canUseRecipes: z.boolean(),
    canGenerateAiRecipes: z.boolean(),
    aiRecipeGenerationRemaining: z.number(),
    aiRecipeImageGenerationRemaining: z.number(),
  }),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const getProfile = async (): Promise<Profile> =>
  (await fetchApi(z.object({ data: ProfileSchema }), '/auth/profile')).data;

const ProfileInsightsSchema = z.object({
  recipes: z.object({ saved: z.number(), completed: z.number() }),
  /** Six mois, du plus ancien au mois en cours, au format AAAA-MM. */
  spendingTrend: z.array(z.object({ month: z.string(), total: z.number() })),
});
export type ProfileInsights = z.infer<typeof ProfileInsightsSchema>;
export type MonthlySpending = ProfileInsights['spendingTrend'][number];

export const getProfileInsights = async (): Promise<ProfileInsights> =>
  (
    await fetchApi(
      z.object({ data: ProfileInsightsSchema }),
      '/user/profile-insights',
    )
  ).data;

export interface PersonalInfoChanges {
  firstName: string;
  lastName: string;
  defaultServings: number;
  primaryGoal: PrimaryGoal | null;
}

export const updatePersonalInfo = async (
  changes: PersonalInfoChanges,
): Promise<void> => {
  await requestApi('/user/profile', {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
};

export const getDietaryPreferences = async (): Promise<DietaryPreferences> =>
  (
    await fetchApi(
      z.object({ data: DietaryPreferencesSchema }),
      '/user/dietary-restrictions',
    )
  ).data;

export const updateDietaryPreferences = async (
  preferences: DietaryPreferences,
): Promise<void> => {
  await requestApi('/user/dietary-restrictions', {
    method: 'PATCH',
    body: JSON.stringify(preferences),
  });
};

export interface OnboardingAnswers {
  defaultServings: number;
  allergens: string[];
  primaryGoal: PrimaryGoal | null;
}

/** Enregistre les réponses, ou `null` pour passer, et renvoie le profil. */
export const completeOnboarding = async (
  answers: OnboardingAnswers | null,
): Promise<Profile> => {
  if (answers !== null) {
    await requestApi('/user/dietary-restrictions', {
      method: 'PATCH',
      body: JSON.stringify({ allergens: answers.allergens }),
    });
  }
  await requestApi('/user/profile', {
    method: 'PATCH',
    body: JSON.stringify({
      ...(answers !== null && {
        defaultServings: answers.defaultServings,
        primaryGoal: answers.primaryGoal,
      }),
      completeProfileOnboarding: true,
    }),
  });
  return getProfile();
};

export const getInitials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word: string): string => word.charAt(0).toUpperCase())
    .join('');
