import DateTimePicker from '@react-native-community/datetimepicker';
import type { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { getErrorMessage } from '@/lib/api';
import { formatFullDate } from '@/lib/format';
import { getCatalogName, STORAGE_LOCATIONS } from '@/lib/invoice-review';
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

interface FieldProps {
  label: string;
  hint?: string;
  children: ReactNode;
}

const INPUT_CLASS_NAME =
  'h-12 rounded-md border border-neutral-400 bg-surface px-3 font-sans text-base text-neutral-900 focus:border-accent-700';

function Field({ label, hint, children }: FieldProps): ReactElement {
  return (
    <View className="gap-2">
      <Text className="font-sans-medium text-base text-neutral-900">
        {label}
      </Text>
      {children}
      {hint !== undefined && (
        <Text className="font-sans text-sm text-neutral-600">{hint}</Text>
      )}
    </View>
  );
}

const toDay = (date: Date): string =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

/** Le sélecteur travaille à l'heure locale, l'API avec un simple jour. */
const toLocalDate = (day: string): Date => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

const formatPrice = (price: number | null | undefined): string =>
  typeof price === 'number' ? price.toFixed(2).replace('.', ',') : '';

/** Accepte « 3,49 » comme « 3.49 » ; renvoie `null` si ce n'est pas un prix. */
const parsePrice = (value: string): number | null => {
  const normalized: string = value.replace(/[\s€]/g, '').replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(normalized) ? Number(normalized) : null;
};

/** Fiche de modification d'une ligne de facture, avant son ajout au stock. */
export function InvoiceItemEditor({
  item,
  categories,
  onClose,
  onSave,
}: InvoiceItemEditorProps): ReactElement {
  const insets = useSafeAreaInsets();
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
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const catalogName: string | null = getCatalogName(item);
  // Un produit déjà connu d'InEat garde la catégorie de sa fiche.
  const hasKnownProduct: boolean = typeof item.productId === 'string';
  const isEstimated: boolean =
    day !== null && day === initialDay && item.expiryDateSource === 'ESTIMATED';

  const handlePick = (_event: DateTimePickerChangeEvent, date: Date): void => {
    setDay(toDay(date));
    // Sur Android, le calendrier est une fenêtre qui se ferme après le choix.
    if (Platform.OS === 'android') setIsPickerOpen(false);
  };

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
    <Modal
      animationType="slide"
      navigationBarTranslucent
      onRequestClose={(): void => {
        if (!isSaving) onClose();
      }}
      statusBarTranslucent
    >
      {/* Les marges sont sur la vue parente : KeyboardAvoidingView remplace
          son propre paddingBottom par la hauteur du clavier. */}
      <View
        className="flex-1 bg-canvas"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <KeyboardAvoidingView behavior="padding" className="flex-1">
          <View className="h-12 flex-row items-center px-3">
            <Pressable
              accessibilityRole="button"
              disabled={isSaving}
              onPress={onClose}
              className="h-12 justify-center px-3"
            >
              <Text className="font-sans-medium text-base text-accent-700">
                Annuler
              </Text>
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-6 px-6 pb-6"
          >
            <Text
              accessibilityRole="header"
              className="font-sans-bold text-3xl text-neutral-900"
            >
              Modifier le produit
            </Text>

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
                item.quantity > 1
                  ? `Pour les ${item.quantity} unités.`
                  : undefined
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

            <Field label="Rangement">
              <View
                accessibilityRole="radiogroup"
                className="flex-row flex-wrap gap-2"
              >
                {STORAGE_LOCATIONS.map(
                  (location: string): ReactElement => (
                    <Choice
                      key={location}
                      label={location}
                      isActive={storage === location}
                      isDisabled={isSaving}
                      onPress={(): void => setStorage(location)}
                    />
                  ),
                )}
              </View>
            </Field>

            <Field
              label="Date de péremption"
              hint={
                isEstimated
                  ? 'Date estimée par InEat. Vérifiez-la sur l’emballage.'
                  : undefined
              }
            >
              <View className="flex-row gap-2">
                <Pressable
                  accessibilityLabel={
                    day === null
                      ? 'Choisir une date de péremption'
                      : `Date de péremption : ${formatFullDate(day)}`
                  }
                  accessibilityRole="button"
                  disabled={isSaving}
                  onPress={(): void => setIsPickerOpen(!isPickerOpen)}
                  className="h-12 flex-1 justify-center rounded-md border border-neutral-400 bg-surface px-3 active:bg-neutral-100"
                >
                  <Text
                    className={`font-sans text-base ${
                      day === null ? 'text-neutral-500' : 'text-neutral-900'
                    }`}
                  >
                    {day === null ? 'Choisir une date' : formatFullDate(day)}
                  </Text>
                </Pressable>
                {day !== null && (
                  <Pressable
                    accessibilityLabel="Retirer la date de péremption"
                    accessibilityRole="button"
                    disabled={isSaving}
                    onPress={(): void => {
                      setDay(null);
                      setIsPickerOpen(false);
                    }}
                    className="h-12 justify-center px-3"
                  >
                    <Text className="font-sans-medium text-sm text-accent-700">
                      Retirer
                    </Text>
                  </Pressable>
                )}
              </View>
              {isPickerOpen && (
                <DateTimePicker
                  mode="date"
                  locale="fr-FR"
                  display={Platform.OS === 'ios' ? 'inline' : 'default'}
                  value={day === null ? new Date() : toLocalDate(day)}
                  onValueChange={handlePick}
                  onDismiss={(): void => setIsPickerOpen(false)}
                />
              )}
            </Field>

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
          </ScrollView>

          <View className="gap-3 border-t border-neutral-200 bg-surface px-6 py-3">
            {error !== null && (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                className="rounded-md bg-danger-50 p-3"
              >
                <Text className="font-sans text-base text-danger-700">
                  {error}
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isSaving, disabled: isSaving }}
              disabled={isSaving}
              onPress={handleSave}
              className="h-12 flex-row items-center justify-center gap-2 rounded-md bg-accent-600 active:bg-accent-800 disabled:opacity-50"
            >
              {isSaving && <ActivityIndicator color="#ffffff" />}
              <Text className="font-sans-medium text-base text-surface">
                {isSaving ? 'Enregistrement…' : 'Enregistrer'}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
