import CircleAlert from 'lucide-react-native/icons/circle-alert';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';
import { formatCurrency, formatRoundCurrency, plural } from '@/lib/format';

interface BudgetProgressProps {
  spent: number;
  total: number;
  daysRemaining: number;
  /** Mois terminé : la phrase passe au passé, sans conseil. */
  isPast?: boolean;
}

/** Part du budget, en %, à partir de laquelle la barre avertit. */
const WARNING_THRESHOLD = 80;

/** Dépensé sur le budget, avec une barre et une phrase. */
export function BudgetProgress({
  spent,
  total,
  daysRemaining,
  isPast = false,
}: BudgetProgressProps): ReactElement {
  const percentage: number = total > 0 ? Math.round((spent / total) * 100) : 0;
  const isOver: boolean = spent > total;
  const isWarning: boolean = !isOver && percentage >= WARNING_THRESHOLD;
  const remaining: number = total - spent;
  const tone: { bar: string; text: string } = isOver
    ? { bar: 'bg-danger-600', text: 'text-danger-700' }
    : isWarning
      ? { bar: 'bg-warning-700', text: 'text-warning-700' }
      : { bar: 'bg-accent-600', text: 'text-neutral-600' };
  const currentNote: string = isOver
    ? `Budget dépassé de ${formatCurrency(-remaining)}. Ça arrive, le mois prochain repart à zéro.`
    : isWarning
      ? `${percentage} % utilisé, il reste ${formatCurrency(remaining)}.`
      : daysRemaining > 0
        ? `Il reste ${formatCurrency(remaining)} pour ${daysRemaining} ${plural(daysRemaining, 'jour', 'jours')}.`
        : `Il reste ${formatCurrency(remaining)}.`;

  const pastNote: string = isOver
    ? `Budget dépassé de ${formatCurrency(-remaining)}.`
    : `Il restait ${formatCurrency(remaining)} à la fin du mois.`;

  return (
    <View className="gap-2">
      <Text className="text-right font-sans text-sm text-neutral-600">
        <Text className="type-h2 text-neutral-900">
          {formatCurrency(spent)}
        </Text>
        {` / ${formatRoundCurrency(total)}`}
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
          {isPast ? pastNote : currentNote}
        </Text>
      </View>
    </View>
  );
}
