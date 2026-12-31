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
import { getCurrentMonth, parsePrice } from '@/lib/format';

interface BudgetFormProps {
  title: string;
  /** Mois « AAAA-MM » du budget à créer. */
  month: string;
  onCreated: () => Promise<void>;
}

/** Création du budget d'un mois qui n'en a pas. */
export function BudgetForm({
  title,
  month,
  onCreated,
}: BudgetFormProps): ReactElement {
  const [amount, setAmount] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const value: number | null = parsePrice(amount);

  const create = async (): Promise<void> => {
    if (value === null || value <= 0) return;
    setIsCreating(true);
    setError(null);
    try {
      await createMonthlyBudget(value, month);
      await onCreated();
    } catch (createError) {
      setError(getErrorMessage(createError));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <WidgetCard
      title={title}
      subtitle="Fixez un montant mensuel pour suivre vos dépenses alimentaires."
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
        {month === getCurrentMonth() && (
          <Text className="font-sans text-sm text-neutral-600">
            Le budget est reconduit automatiquement chaque mois.
          </Text>
        )}
      </View>
    </WidgetCard>
  );
}
