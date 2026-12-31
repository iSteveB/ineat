import { z } from 'zod';

import { fetchApi, requestApi } from '@/lib/api';
import { getCurrentMonth } from '@/lib/format';

const BudgetStatsSchema = z.object({
  totalBudget: z.number(),
  totalSpent: z.number(),
  daysRemaining: z.number(),
  averageDailySpending: z.number(),
  suggestedDailyBudget: z.number(),
  isOverBudget: z.boolean(),
});
export type BudgetStats = z.infer<typeof BudgetStatsSchema>;

const BudgetSchema = z.object({ id: z.string(), amount: z.number() });
export type Budget = z.infer<typeof BudgetSchema>;

const ExpenseSchema = z.object({
  id: z.string(),
  amount: z.number(),
  date: z.string(),
  /** Nom du produit acheté. */
  notes: z.string().nullish(),
  category: z.string().nullish(),
  source: z.string().nullish(),
});
export type Expense = z.infer<typeof ExpenseSchema>;

const MonthBudgetSchema = z.object({
  budget: BudgetSchema,
  stats: BudgetStatsSchema,
  expenses: z.array(ExpenseSchema),
});
export type MonthBudget = z.infer<typeof MonthBudgetSchema>;

/**
 * Budget d'un mois « AAAA-MM », ou `null` s'il n'en a pas. Seule la route du
 * mois en cours reconduit le budget du mois précédent.
 */
export const getMonthBudget = async (
  month: string,
): Promise<MonthBudget | null> =>
  (
    await fetchApi(
      z.object({ data: MonthBudgetSchema.nullable() }),
      month === getCurrentMonth()
        ? '/budget/current'
        : `/budget/month/${month}`,
    )
  ).data;

/** `null` tant qu'aucun budget n'est défini pour le mois. */
export const getCurrentBudget = async (): Promise<BudgetStats | null> =>
  (await getMonthBudget(getCurrentMonth()))?.stats ?? null;

export const createMonthlyBudget = async (
  amount: number,
  month: string,
): Promise<void> => {
  const [year, monthNumber = 1] = month.split('-').map(Number);
  await requestApi('/budget/monthly', {
    method: 'POST',
    // Le backend attend le mois de 0 à 11.
    body: JSON.stringify({ amount, year, month: monthNumber - 1 }),
  });
};

export const updateBudgetAmount = async (
  budgetId: string,
  amount: number,
): Promise<void> => {
  await requestApi(`/budget/${budgetId}`, {
    method: 'PUT',
    body: JSON.stringify({ amount }),
  });
};
