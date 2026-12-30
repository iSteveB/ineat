import { useState } from 'react';
import type { ReactElement } from 'react';
import { TextInput } from 'react-native';

import { EditorModal } from '@/components/editor-modal';
import {
  DateField,
  Field,
  INPUT_CLASS_NAME,
  StorageField,
} from '@/components/form-fields';
import { getErrorMessage } from '@/lib/api';
import { formatPrice, parsePrice } from '@/lib/format';
import { formatNumber, getUnitLabel, parseQuantity } from '@/lib/stock';
import type { StockLot, StockLotChanges } from '@/lib/stock';

interface StockLotEditorProps {
  lot: StockLot;
  unitType: string;
  onClose: () => void;
  onSave: (changes: StockLotChanges) => Promise<void>;
}

/** Fiche de modification d'un achat déjà dans le stock. */
export function StockLotEditor({
  lot,
  unitType,
  onClose,
  onSave,
}: StockLotEditorProps): ReactElement {
  const initialQuantity: string = formatNumber(lot.quantity);
  const initialPrice: string = formatPrice(lot.purchasePrice);
  const initialExpiryDay: string | null = lot.expiryDate?.slice(0, 10) ?? null;
  const initialPurchaseDay: string = lot.purchaseDate.slice(0, 10);
  const [quantity, setQuantity] = useState<string>(initialQuantity);
  const [price, setPrice] = useState<string>(initialPrice);
  const [storage, setStorage] = useState<string | null>(
    lot.storageLocation ?? null,
  );
  const [expiryDay, setExpiryDay] = useState<string | null>(initialExpiryDay);
  const [purchaseDay, setPurchaseDay] = useState<string>(initialPurchaseDay);
  const [notes, setNotes] = useState<string>(lot.notes ?? '');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const unitLabel: string = getUnitLabel(unitType);
  const isEstimated: boolean =
    expiryDay !== null &&
    expiryDay === initialExpiryDay &&
    lot.expiryDateSource === 'ESTIMATED';

  const handleSave = async (): Promise<void> => {
    // Seuls les champs modifiés sont envoyés.
    const changes: StockLotChanges = {};
    if (quantity !== initialQuantity) {
      const parsedQuantity: number | null = parseQuantity(quantity);
      if (parsedQuantity === null) {
        setError('Indiquez une quantité supérieure à 0.');
        return;
      }
      changes.quantity = parsedQuantity;
    }
    if (price !== initialPrice) {
      const parsedPrice: number | null = parsePrice(price);
      if (parsedPrice === null) {
        setError('Indiquez un prix valide, par exemple 3,49.');
        return;
      }
      changes.purchasePrice = parsedPrice;
    }
    if (storage !== null && storage !== lot.storageLocation) {
      changes.storageLocation = storage;
    }
    if (expiryDay !== initialExpiryDay) changes.expiryDate = expiryDay;
    if (purchaseDay !== initialPurchaseDay) changes.purchaseDate = purchaseDay;
    if (notes.trim() !== (lot.notes ?? '')) changes.notes = notes.trim();

    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onSave(changes);
    } catch (saveError) {
      setError(getErrorMessage(saveError));
      setIsSaving(false);
    }
  };

  return (
    <EditorModal
      title="Modifier cet achat"
      error={error}
      isSaving={isSaving}
      onClose={onClose}
      onSave={handleSave}
    >
      <Field label={unitLabel === '' ? 'Quantité' : `Quantité (${unitLabel})`}>
        <TextInput
          accessibilityLabel="Quantité"
          editable={!isSaving}
          inputMode="decimal"
          onChangeText={setQuantity}
          value={quantity}
          className={INPUT_CLASS_NAME}
        />
      </Field>

      <StorageField
        storage={storage}
        isDisabled={isSaving}
        onChange={setStorage}
      />

      <DateField
        label="Date de péremption"
        hint={
          isEstimated
            ? 'Date estimée par InEat. Vérifiez-la sur l’emballage.'
            : undefined
        }
        day={expiryDay}
        isDisabled={isSaving}
        onChange={setExpiryDay}
        onRemove={(): void => setExpiryDay(null)}
      />

      <Field label="Prix payé (€)">
        <TextInput
          accessibilityLabel="Prix payé en euros"
          editable={!isSaving}
          inputMode="decimal"
          onChangeText={setPrice}
          placeholder="0,00"
          placeholderTextColorClassName="accent-neutral-500"
          value={price}
          className={INPUT_CLASS_NAME}
        />
      </Field>

      <DateField
        label="Date d’achat"
        day={purchaseDay}
        isDisabled={isSaving}
        maximumDate={new Date()}
        onChange={setPurchaseDay}
      />

      <Field label="Notes">
        <TextInput
          accessibilityLabel="Notes"
          editable={!isSaving}
          multiline
          onChangeText={setNotes}
          placeholder="Facultatif"
          placeholderTextColorClassName="accent-neutral-500"
          textAlignVertical="top"
          value={notes}
          className="min-h-24 rounded-md border border-neutral-400 bg-surface p-3 font-sans text-base text-neutral-900 focus:border-accent-700"
        />
      </Field>
    </EditorModal>
  );
}
