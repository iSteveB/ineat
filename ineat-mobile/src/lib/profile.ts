import { z } from 'zod';

import { fetchApi } from '@/lib/api';

const PRIMARY_GOALS = [
  'REDUCE_WASTE',
  'SAVE_MONEY',
  'EAT_BETTER',
  'FIND_MEAL_IDEAS',
] as const;
export type PrimaryGoal = (typeof PRIMARY_GOALS)[number];

const ProfileSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullish(),
  primaryGoal: z.enum(PRIMARY_GOALS).nullish().catch(null),
  defaultServings: z.number().catch(4),
  capabilities: z.object({
    inventoryLimit: z.number(),
    driveImportsRemaining: z.number(),
    canUseRecipes: z.boolean(),
    canGenerateAiRecipes: z.boolean(),
    aiRecipeGenerationRemaining: z.number(),
  }),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const getProfile = async (): Promise<Profile> =>
  (await fetchApi(z.object({ data: ProfileSchema }), '/auth/profile')).data;
