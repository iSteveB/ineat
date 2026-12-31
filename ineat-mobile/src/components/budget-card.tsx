import type { ReactElement } from 'react';
import { Text } from 'react-native';

import { BudgetForm } from '@/components/budget-form';
import { BudgetProgress } from '@/components/budget-progress';
import { WidgetCard } from '@/components/widget-card';
import type { BudgetStats } from '@/lib/budget';
import {
  formatBudgetMonth,
  formatCurrency,
  getCurrentMonth,
} from '@/lib/format';

interface BudgetCardProps {
  /** `null` tant qu'aucun budget n'est défini. */
  stats: BudgetStats | null;
  now: Date;
  onOpenBudget: () => void;
  onCreated: () => Promise<void>;
}

/** Budget du mois sur l'accueil : dépenses, barre de progression et conseil. */
export function BudgetCard({
  stats,
  now,
  onOpenBudget,
  onCreated,
}: BudgetCardProps): ReactElement {
  if (stats === null) {
    return (
      <BudgetForm
        title="Budget"
        month={getCurrentMonth()}
        onCreated={onCreated}
      />
    );
  }

  return (
    <WidgetCard
      title="Budget"
      subtitle={formatBudgetMonth(now)}
      action={{ label: 'Détails', onPress: onOpenBudget }}
    >
      <BudgetProgress
        spent={stats.totalSpent}
        total={stats.totalBudget}
        daysRemaining={stats.daysRemaining}
      />
      {stats.daysRemaining > 0 && !stats.isOverBudget && (
        <Text className="mt-3 rounded-md bg-neutral-50 px-3 py-2 font-sans text-sm text-neutral-700">
          {`Conseillé : ${formatCurrency(stats.suggestedDailyBudget)} par jour jusqu’à la fin du mois.`}
        </Text>
      )}
    </WidgetCard>
  );
}
