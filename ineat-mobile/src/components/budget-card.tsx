import CircleAlert from 'lucide-react-native/icons/circle-alert';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import Wallet from 'lucide-react-native/icons/wallet';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { Field, INPUT_CLASS_NAME } from '@/components/form-fields';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { createMonthlyBudget } from '@/lib/budget';
import type { BudgetStats } from '@/lib/budget';
import { COLORS } from '@/lib/colors';
import {
  formatCurrency,
  formatRoundCurrency,
  formatBudgetMonth,
  parsePrice,
  plural,
} from '@/lib/format';

interface BudgetCardProps {
  /** `null` tant qu'aucun budget n'est défini. */
  stats: BudgetStats | null;
  now: Date;
  /** Absent sur la page Budget elle-même. */
  onOpenBudget?: () => void;
  onCreated: () => Promise<void>;
}

/** Part du budget, en %, à partir de laquelle la barre avertit. */
const WARNING_THRESHOLD = 80;

function BudgetForm({
  onCreated,
}: Pick<BudgetCardProps, 'onCreated'>): ReactElement {
  const [amount, setAmount] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const value: number | null = parsePrice(amount);

  const create = async (): Promise<void> => {
    if (value === null || value <= 0) return;
    setIsCreating(true);
    setError(null);
    try {
      await createMonthlyBudget(value);
      await onCreated();
    } catch (createError) {
      setError(getErrorMessage(createError));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <WidgetCard
      title="Budget"
      subtitle="Définissez un budget mensuel pour suivre vos dépenses alimentaires."
    >
      <View className="gap-3">
        <Field label="Montant mensuel (€)">
          <TextInput
            accessibilityLabel="Montant mensuel en euros"
            editable={!isCreating}
            inputMode="decimal"
            onChangeText={setAmount}
            placeholder="Ex. 300"
            placeholderTextColorClassName="accent-neutral-500"
            value={amount}
            className={INPUT_CLASS_NAME}
          />
        </Field>
        {error !== null && <ErrorNotice message={error} />}
        <Button
          label={isCreating ? 'Création…' : 'Créer mon budget'}
          icon={Wallet}
          isBusy={isCreating}
          isDisabled={value === null || value <= 0}
          onPress={(): void => void create()}
        />
        <Text className="font-sans text-sm text-neutral-600">
          Le budget est reconduit automatiquement chaque mois.
        </Text>
      </View>
    </WidgetCard>
  );
}

/** Budget du mois : dépenses, barre de progression et conseil. */
export function BudgetCard({
  stats,
  now,
  onOpenBudget,
  onCreated,
}: BudgetCardProps): ReactElement {
  if (stats === null) return <BudgetForm onCreated={onCreated} />;

  const { totalBudget, totalSpent, daysRemaining, suggestedDailyBudget } =
    stats;
  const percentage: number =
    totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
  const isOver: boolean = totalSpent > totalBudget;
  const isWarning: boolean = !isOver && percentage >= WARNING_THRESHOLD;
  const remaining: number = totalBudget - totalSpent;
  const tone: { bar: string; text: string } = isOver
    ? { bar: 'bg-danger-600', text: 'text-danger-700' }
    : isWarning
      ? { bar: 'bg-warning-700', text: 'text-warning-700' }
      : { bar: 'bg-accent-600', text: 'text-neutral-600' };
  const note: string = isOver
    ? `Budget dépassé de ${formatCurrency(-remaining)}. Ça arrive, le mois prochain repart à zéro.`
    : isWarning
      ? `${percentage} % utilisé, il reste ${formatCurrency(remaining)}.`
      : daysRemaining > 0
        ? `Il reste ${formatCurrency(remaining)} pour ${daysRemaining} ${plural(daysRemaining, 'jour', 'jours')}.`
        : `Il reste ${formatCurrency(remaining)}.`;

  return (
    <WidgetCard
      title="Budget"
      subtitle={formatBudgetMonth(now)}
      action={onOpenBudget && { label: 'Détails', onPress: onOpenBudget }}
    >
      <View className="gap-2">
        <Text className="text-right font-sans text-sm text-neutral-600">
          <Text className="type-h2 text-neutral-900">
            {formatCurrency(totalSpent)}
          </Text>
          {` / ${formatRoundCurrency(totalBudget)}`}
        </Text>
        <View
          accessibilityLabel="Budget utilisé"
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.min(percentage, 100),
          }}
          className="h-2.5 overflow-hidden rounded-full bg-neutral-100"
        >
          <View
            className={`h-full rounded-full ${tone.bar}`}
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </View>
        <View className="flex-row items-center gap-1.5">
          {isOver && <CircleAlert size={16} color={COLORS.danger700} />}
          {isWarning && <TriangleAlert size={16} color={COLORS.warning700} />}
          <Text className={`flex-1 font-sans text-sm ${tone.text}`}>
            {note}
          </Text>
        </View>
      </View>
      {daysRemaining > 0 && !isOver && (
        <Text className="mt-3 rounded-md bg-neutral-50 px-3 py-2 font-sans text-sm text-neutral-700">
          {`Conseillé : ${formatCurrency(suggestedDailyBudget)} par jour jusqu’à la fin du mois.`}
        </Text>
      )}
    </WidgetCard>
  );
}
