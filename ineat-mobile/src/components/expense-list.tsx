import ReceiptEuro from 'lucide-react-native/icons/receipt-euro';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { WidgetCard } from '@/components/widget-card';
import type { Expense } from '@/lib/budget';
import { COLORS } from '@/lib/colors';
import { formatCurrency, formatShortDate, plural } from '@/lib/format';

/** Une facture ajoute une dépense par produit : la liste peut être longue. */
const PREVIEW_COUNT = 15;

/** Dépenses d'un mois, de la plus récente à la plus ancienne. */
export function ExpenseList({
  expenses,
}: {
  expenses: Expense[];
}): ReactElement {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const count: number = expenses.length;
  const shown: Expense[] = isExpanded
    ? expenses
    : expenses.slice(0, PREVIEW_COUNT);

  return (
    <WidgetCard
      title="Dépenses du mois"
      subtitle={`${count} ${plural(count, 'dépense enregistrée', 'dépenses enregistrées')}`}
    >
      {count === 0 && (
        <View className="flex-row items-center gap-3 rounded-md bg-neutral-50 p-4">
          <ReceiptEuro size={24} color={COLORS.neutral600} />
          <Text className="flex-1 font-sans text-sm text-neutral-700">
            Ajoutez un produit avec son prix : la dépense apparaîtra ici
            automatiquement.
          </Text>
        </View>
      )}
      {shown.map(
        (
          { id, notes, date, category, source, amount }: Expense,
          index: number,
        ): ReactElement => (
          <View
            key={id}
            accessible
            className={`flex-row items-center gap-3 py-3 ${
              index === 0 ? '' : 'border-t border-neutral-200'
            }`}
          >
            <View className="size-10 items-center justify-center rounded-md bg-neutral-50">
              <ReceiptEuro size={20} color={COLORS.neutral700} />
            </View>
            <View className="flex-1">
              <Text
                numberOfLines={1}
                className="font-sans-medium text-base text-neutral-900"
              >
                {notes || 'Dépense'}
              </Text>
              <Text
                numberOfLines={1}
                className="font-sans text-sm text-neutral-600"
              >
                {[formatShortDate(date), category || 'Autre', source]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            <Text className="font-sans-medium text-base text-neutral-900">
              {amount > 0 ? formatCurrency(amount) : '–'}
            </Text>
          </View>
        ),
      )}
      {shown.length < count && (
        <Button
          label={`Voir les ${count} dépenses`}
          variant="secondary"
          onPress={(): void => setIsExpanded(true)}
          className="mt-3"
        />
      )}
    </WidgetCard>
  );
}
