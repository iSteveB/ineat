import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Choice } from '@/components/choice';
import { EditorModal } from '@/components/editor-modal';
import {
  DateField,
  Field,
  INPUT_CLASS_NAME,
  StorageField,
} from '@/components/form-fields';
import { getErrorMessage } from '@/lib/api';
import { formatPrice, parsePrice } from '@/lib/format';
import { getCatalogName } from '@/lib/invoice-review';
import type {
  Category,
  InvoiceItem,
  InvoiceItemChanges,
} from '@/lib/invoice-review';

interface InvoiceItemEditorProps {
  item: InvoiceItem;
  categories: Category[];
  onClose: () => void;
  onSave: (changes: InvoiceItemChanges) => Promise<void>;
}

/** Fiche de modification d'une ligne de facture, avant son ajout au stock. */
export function InvoiceItemEditor({
  item,
  categories,
  onClose,
  onSave,
}: InvoiceItemEditorProps): ReactElement {
  const initialDay: string | null = item.expiryDate?.slice(0, 10) ?? null;
  const [name, setName] = useState<string>(item.detectedName);
  const [price, setPrice] = useState<string>(formatPrice(item.totalPrice));
  const [category, setCategory] = useState<string | null>(
    item.category ?? null,
  );
  const [storage, setStorage] = useState<string | null>(
    item.storageLocation ?? null,
  );
  const [day, setDay] = useState<string | null>(initialDay);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const catalogName: string | null = getCatalogName(item);
  // Un produit déjà connu d'InEat garde la catégorie de sa fiche.
  const hasKnownProduct: boolean = typeof item.productId === 'string';
  const isEstimated: boolean =
    day !== null && day === initialDay && item.expiryDateSource === 'ESTIMATED';

  const handleSave = async (): Promise<void> => {
    const trimmedName: string = name.trim();
    if (trimmedName === '') {
      setError('Indiquez le nom du produit.');
      return;
    }

    // Seuls les champs modifiés sont envoyés.
    const changes: InvoiceItemChanges = {};
    if (trimmedName !== item.detectedName) changes.detectedName = trimmedName;
    if (price !== formatPrice(item.totalPrice)) {
      const totalPrice: number | null = parsePrice(price);
      if (totalPrice === null) {
        setError('Indiquez un prix valide, par exemple 3,49.');
        return;
      }
      changes.totalPrice = totalPrice;
      changes.unitPrice = Math.round((totalPrice / item.quantity) * 100) / 100;
    }
    if (category !== null && category !== item.category) {
      changes.category = category;
    }
    if (storage !== null && storage !== item.storageLocation) {
      changes.storageLocation = storage;
    }
    if (day !== initialDay) changes.expiryDate = day;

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
      title="Modifier le produit"
      error={error}
      isSaving={isSaving}
      onClose={onClose}
      onSave={handleSave}
    >
      {catalogName === null ? (
        <Field label="Nom">
          <TextInput
            accessibilityLabel="Nom"
            editable={!isSaving}
            onChangeText={setName}
            value={name}
            className={INPUT_CLASS_NAME}
          />
        </Field>
      ) : (
        <Field
          label="Nom"
          hint="Ce nom vient de la fiche du produit. C’est lui que vous verrez dans votre stock."
        >
          <Text className="font-sans text-base text-neutral-900">
            {catalogName}
          </Text>
        </Field>
      )}

      <Field
        label="Prix payé (€)"
        hint={
          item.quantity > 1 ? `Pour les ${item.quantity} unités.` : undefined
        }
      >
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
        day={day}
        isDisabled={isSaving}
        onChange={setDay}
        onRemove={(): void => setDay(null)}
      />

      {!hasKnownProduct && (
        <Field label="Catégorie">
          <View
            accessibilityRole="radiogroup"
            className="flex-row flex-wrap gap-2"
          >
            {categories.map(
              ({ slug, name: categoryName }: Category): ReactElement => (
                <Choice
                  key={slug}
                  label={categoryName}
                  isActive={category === slug}
                  isDisabled={isSaving}
                  onPress={(): void => setCategory(slug)}
                />
              ),
            )}
          </View>
        </Field>
      )}
    </EditorModal>
  );
}
