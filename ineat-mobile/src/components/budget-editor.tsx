import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, TextInput } from 'react-native';

import { EditorModal } from '@/components/editor-modal';
import { Field, INPUT_CLASS_NAME } from '@/components/form-fields';
import { getErrorMessage } from '@/lib/api';
import { updateBudgetAmount } from '@/lib/budget';
import type { Budget } from '@/lib/budget';
import { formatRoundCurrency, parsePrice } from '@/lib/format';

interface BudgetEditorProps {
  budget: Budget;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

/** Change le montant du budget en cours. */
export function BudgetEditor({
  budget,
  onClose,
  onSaved,
}: BudgetEditorProps): ReactElement {
  const [amount, setAmount] = useState<string>(
    String(budget.amount).replace('.', ','),
  );
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (): Promise<void> => {
    const value: number | null = parsePrice(amount);
    if (value === null || value <= 0) {
      setError('Indiquez un montant en euros, par exemple 350');
      return;
    }
    if (value === budget.amount) {
      setError('C’est déjà votre montant actuel');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await updateBudgetAmount(budget.id, value);
      await onSaved();
      onClose();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
      setIsSaving(false);
    }
  };

  return (
    <EditorModal
      title="Modifier le budget"
      error={error}
      isSaving={isSaving}
      onClose={onClose}
      onSave={(): void => void save()}
    >
      <Text className="rounded-lg bg-info-50 px-4 py-3 font-sans text-sm text-info-700">
        Seul le montant change : vos dépenses sont conservées.
      </Text>
      <Field
        label="Nouveau montant (€)"
        hint={`Montant actuel : ${formatRoundCurrency(budget.amount)}`}
      >
        <TextInput
          accessibilityLabel="Nouveau montant en euros"
          editable={!isSaving}
          inputMode="decimal"
          onChangeText={setAmount}
          onSubmitEditing={(): void => void save()}
          placeholder="Ex. 350"
          placeholderTextColorClassName="accent-neutral-500"
          value={amount}
          className={INPUT_CLASS_NAME}
        />
      </Field>
    </EditorModal>
  );
}
