import { Budget, Expense } from '../../../prisma/generated/prisma/client';
import { calculateBudgetStats } from './budget.schema';

const budget = {
  amount: 300,
  periodStart: new Date(2026, 10, 1),
  periodEnd: new Date(2026, 10, 30, 23, 59, 59, 999),
} as Budget;
const expenses = [{ amount: 150 }] as Expense[];

describe('calculateBudgetStats', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('calcule la moyenne sur les jours écoulés du mois en cours', () => {
    jest.setSystemTime(new Date(2026, 10, 10, 12));

    const stats = calculateBudgetStats(budget, expenses);

    expect(stats.averageDailySpending).toBe(15);
    expect(stats.daysRemaining).toBe(20);
  });

  it('calcule la moyenne d’un mois passé sur ses seuls jours', () => {
    jest.setSystemTime(new Date(2026, 11, 31, 12));

    const stats = calculateBudgetStats(budget, expenses);

    expect(stats.averageDailySpending).toBe(5);
    expect(stats.daysRemaining).toBe(0);
  });
});
