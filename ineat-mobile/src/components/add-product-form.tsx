import { useRouter } from 'expo-router';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Choice } from '@/components/choice';
import { ErrorNotice } from '@/components/error-notice';
import {
  DateField,
  Field,
  INPUT_CLASS_NAME,
  StorageField,
} from '@/components/form-fields';
import { NutriScore } from '@/components/nutri-score';
import { useProfile } from '@/components/profile-provider';
import { ProductImage } from '@/components/product-image';
import { getErrorMessage, StockFullError } from '@/lib/api';
import { parsePrice, toDay } from '@/lib/format';
import type { Category } from '@/lib/invoice-review';
import { UNIT_TYPES } from '@/lib/add-product';
import type { NewStockItem, ProductDraft, UnitType } from '@/lib/add-product';
import { getPaywallHref } from '@/lib/paywall';
import { getUnitLabel, parseQuantity } from '@/lib/stock';
import { suggestStorage } from '@/lib/storage-locations';
import { useBottomInset } from '@/lib/use-keyboard';
import { KeyboardSpace } from '@/components/keyboard-space';

interface AddProductFormProps {
  product: ProductDraft;
  categories: Category[];
  /** Nom proposé quand le produit reste à créer. */
  initialName?: string;
  backLabel: string;
  onBack: () => void;
  /** Rejette la promesse quand l'ajout échoue : l'erreur s'affiche ici. */
  onSubmit: (item: NewStockItem) => Promise<void>;
}

/** Page qui complète un produit trouvé ou à créer, puis l'ajoute au stock. */
export function AddProductForm({
  product,
  categories,
  initialName = '',
  backLabel,
  onBack,
  onSubmit,
}: AddProductFormProps): ReactElement {
  const router = useRouter();
  const { profile } = useProfile();
  const insets = useSafeAreaInsets();
  const bottomInset: number = useBottomInset();
  const [name, setName] = useState<string>(product.name ?? initialName);
  const [brand, setBrand] = useState<string>(product.brand ?? '');
  const [category, setCategory] = useState<string | null>(product.category);
  const [quantity, setQuantity] = useState<string>('1');
  const [unitType, setUnitType] = useState<UnitType>(product.unitType);
  const [expiryDay, setExpiryDay] = useState<string | null>(null);
  const [storage, setStorage] = useState<string | null>(
    product.storageLocation,
  );
  const [price, setPrice] = useState<string>('');
  const [purchaseDay, setPurchaseDay] = useState<string>(() =>
    toDay(new Date()),
  );
  const [notes, setNotes] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Une fiche trouvée garde son nom : il est commun à tous les utilisateurs.
  const hasName: boolean = product.name !== null;
  const unitLabel: string = getUnitLabel(unitType);

  const handleSubmit = async (): Promise<void> => {
    const trimmedName: string = name.trim();
    const parsedQuantity: number | null = parseQuantity(quantity);
    const parsedPrice: number | null =
      price.trim() === '' ? null : parsePrice(price);

    if (trimmedName === '') {
      setError('Indiquez le nom du produit.');
      return;
    }
    if (category === null) {
      setError('Choisissez une catégorie.');
      return;
    }
    if (parsedQuantity === null) {
      setError('Indiquez une quantité supérieure à 0.');
      return;
    }
    if (price.trim() !== '' && parsedPrice === null) {
      setError('Indiquez un prix valide, par exemple 3,49.');
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onSubmit({
        name: trimmedName,
        brand: brand.trim() || null,
        category,
        quantity: parsedQuantity,
        unitType,
        purchaseDate: purchaseDay,
        expiryDate: expiryDay,
        purchasePrice: parsedPrice,
        storageLocation: storage,
        notes: notes.trim(),
      });
    } catch (submitError) {
      setIsSaving(false);
      if (
        submitError instanceof StockFullError &&
        profile?.effectivePlan === 'FREE'
      ) {
        // La saisie reste en place : il suffira de valider au retour.
        router.push(getPaywallHref(profile, 'STOCK'));
        return;
      }
      setError(getErrorMessage(submitError));
    }
  };

  return (
    // Cette vue impose sa propre marge basse : celle de l'écran va dedans.
    <KeyboardSpace>
      <View
        className="flex-row items-center gap-1 border-b border-neutral-200 bg-surface px-2 pb-2"
        style={{ paddingTop: insets.top + 8 }}
      >
        <Button
          label={backLabel}
          icon={ArrowLeft}
          variant="ghost"
          isIconOnly
          isDisabled={isSaving}
          onPress={onBack}
        />
        <Text
          accessibilityRole="header"
          className="type-h2 flex-1 text-neutral-900"
        >
          {product.isKnown ? 'Ajouter au stock' : 'Nouveau produit'}
        </Text>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-5 p-4"
        className="flex-1"
      >
        {hasName ? (
          <View className="card flex-row items-center gap-4 p-4">
            <ProductImage imageUrl={product.imageUrl} categorySlug={category} />
            <View className="flex-1">
              <Text className="type-h3 text-neutral-900">{product.name}</Text>
              {product.brand !== null && (
                <Text className="font-sans text-sm text-neutral-600">
                  {product.brand}
                </Text>
              )}
            </View>
            {product.nutriscore !== null && (
              <NutriScore score={product.nutriscore} size="sm" />
            )}
          </View>
        ) : (
          <>
            <Field label="Nom du produit">
              <TextInput
                accessibilityLabel="Nom du produit"
                editable={!isSaving}
                onChangeText={setName}
                placeholder="Ex. : Yaourt nature"
                placeholderTextColorClassName="accent-neutral-500"
                value={name}
                className={INPUT_CLASS_NAME}
              />
            </Field>
            <Field label="Marque">
              <TextInput
                accessibilityLabel="Marque"
                editable={!isSaving}
                onChangeText={setBrand}
                placeholder="Facultatif"
                placeholderTextColorClassName="accent-neutral-500"
                value={brand}
                className={INPUT_CLASS_NAME}
              />
            </Field>
          </>
        )}

        <Field
          label={unitLabel === '' ? 'Quantité' : `Quantité (${unitLabel})`}
        >
          <TextInput
            accessibilityLabel="Quantité"
            editable={!isSaving}
            inputMode="decimal"
            onChangeText={setQuantity}
            selectTextOnFocus
            value={quantity}
            className={INPUT_CLASS_NAME}
          />
          {!product.isKnown && (
            <View
              accessibilityLabel="Unité"
              accessibilityRole="radiogroup"
              className="flex-row flex-wrap gap-2"
            >
              {UNIT_TYPES.map((unit: UnitType): ReactElement => (
                <Choice
                  key={unit}
                  label={getUnitLabel(unit) || 'Unité'}
                  isActive={unitType === unit}
                  isDisabled={isSaving}
                  onPress={(): void => setUnitType(unit)}
                />
              ))}
            </View>
          )}
        </Field>

        <DateField
          label="Date de péremption"
          hint={
            expiryDay === null
              ? 'Sans date, InEat en estime une quand c’est possible.'
              : undefined
          }
          day={expiryDay}
          isDisabled={isSaving}
          onChange={setExpiryDay}
          onRemove={(): void => setExpiryDay(null)}
        />

        {!product.isKnown && (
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
                    onPress={(): void => {
                      setCategory(slug);
                      if (storage === null) setStorage(suggestStorage(slug));
                    }}
                  />
                ),
              )}
            </View>
          </Field>
        )}

        <StorageField
          storage={storage}
          isDisabled={isSaving}
          onChange={setStorage}
        />

        <Field label="Prix payé (€)" hint="Compté dans votre budget.">
          <TextInput
            accessibilityLabel="Prix payé en euros"
            editable={!isSaving}
            inputMode="decimal"
            onChangeText={setPrice}
            placeholder="Facultatif"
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
            placeholder="Ex. : entamé, à finir vite"
            placeholderTextColorClassName="accent-neutral-500"
            textAlignVertical="top"
            value={notes}
            className="min-h-24 rounded-md border border-neutral-400 bg-surface p-3 font-sans text-base text-neutral-900 focus:border-accent-700"
          />
        </Field>
      </ScrollView>

      <View
        className="gap-3 border-t border-neutral-200 bg-surface px-4 pt-3"
        style={{ paddingBottom: bottomInset + 12 }}
      >
        {error !== null && <ErrorNotice message={error} />}
        <Button
          label={isSaving ? 'Ajout…' : 'Ajouter le produit'}
          isBusy={isSaving}
          onPress={(): void => void handleSubmit()}
        />
      </View>
    </KeyboardSpace>
  );
}
