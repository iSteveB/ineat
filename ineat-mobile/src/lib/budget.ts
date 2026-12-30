import { z } from 'zod';

import { fetchApi, requestApi } from '@/lib/api';

const BudgetStatsSchema = z.object({
  totalBudget: z.number(),
  totalSpent: z.number(),
  daysRemaining: z.number(),
  suggestedDailyBudget: z.number(),
  isOverBudget: z.boolean(),
});
export type BudgetStats = z.infer<typeof BudgetStatsSchema>;

/** `null` tant qu'aucun budget n'est défini pour le mois. */
export const getCurrentBudget = async (): Promise<BudgetStats | null> => {
  const { data } = await fetchApi(
    z.object({ data: z.object({ stats: BudgetStatsSchema }).nullable() }),
    '/budget/current',
  );
  return data?.stats ?? null;
};

export const createMonthlyBudget = async (amount: number): Promise<void> => {
  const today = new Date();
  await requestApi('/budget/monthly', {
    method: 'POST',
    // Le backend attend le mois de 0 à 11, comme `getMonth`.
    body: JSON.stringify({
      amount,
      year: today.getFullYear(),
      month: today.getMonth(),
    }),
  });
};
