import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { BudgetProgress } from '@/components/budget-progress';
import { WidgetCard } from '@/components/widget-card';
import type { BudgetStats } from '@/lib/budget';
import { formatCurrency } from '@/lib/format';

interface Figure {
  label: string;
  value: number;
  className?: string;
}

/** Synthèse d'un mois : la barre de progression, puis les chiffres clés. */
export function BudgetOverview({
  stats,
  isPast,
}: {
  stats: BudgetStats;
  isPast: boolean;
}): ReactElement {
  const remaining: number = stats.totalBudget - stats.totalSpent;
  const isOver: boolean = remaining < 0;
  const figures: Figure[] = [
    { label: 'Budget', value: stats.totalBudget },
    { label: 'Dépensé', value: stats.totalSpent },
    {
      label: isOver ? 'Dépassement' : 'Restant',
      value: Math.abs(remaining),
      className: isOver ? 'text-danger-700' : 'text-accent-700',
    },
    { label: 'Moyenne par jour', value: stats.averageDailySpending },
  ];

  return (
    <WidgetCard title="Vue d’ensemble">
      <BudgetProgress
        spent={stats.totalSpent}
        total={stats.totalBudget}
        daysRemaining={stats.daysRemaining}
        isPast={isPast}
      />
      <View className="mt-5 flex-row flex-wrap gap-3">
        {figures.map(
          ({
            label,
            value,
            className = 'text-neutral-900',
          }: Figure): ReactElement => (
            <View
              key={label}
              accessible
              className="grow basis-[45%] rounded-md bg-neutral-50 p-3"
            >
              <Text className="font-sans text-sm text-neutral-600">
                {label}
              </Text>
              <Text className={`mt-0.5 font-sans-bold text-xl ${className}`}>
                {formatCurrency(value)}
              </Text>
            </View>
          ),
        )}
      </View>
    </WidgetCard>
  );
}
