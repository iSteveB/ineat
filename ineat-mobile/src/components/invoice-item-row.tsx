import type { ReactElement } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';

import { Choice } from '@/components/choice';
import { formatCurrency, formatFullDate } from '@/lib/format';
import {
  canBeAdded,
  hasSearchFailed,
  isLikelyUnavailable,
  needsProductForm,
} from '@/lib/invoice-review';
import type {
  Category,
  InvoiceItem,
  ProductForm,
} from '@/lib/invoice-review';

interface InvoiceItemRowProps {
  item: InvoiceItem;
  /** Présent quand la catégorie manque ou vient d'être choisie ici. */
  categories: Category[] | null;
  isSelected: boolean;
  isSearching: boolean;
  isDisabled: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onQuantityChange: (quantity: number) => void;
  onProductFormChange: (productForm: ProductForm) => void;
  onCategoryChange: (category: string) => void;
  onRetrySearch: () => void;
}

interface QuantityButtonProps {
  symbol: string;
  label: string;
  isDisabled: boolean;
  onPress: () => void;
}

const PRODUCT_FORM_OPTIONS: { value: ProductForm; label: string }[] = [
  { value: 'FRESH', label: 'Frais' },
  { value: 'BULK', label: 'En vrac' },
  { value: 'PACKAGED', label: 'Emballé' },
];

function QuantityButton({
  symbol,
  label,
  isDisabled,
  onPress,
}: QuantityButtonProps): ReactElement {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className="size-11 items-center justify-center rounded-md border border-neutral-300 bg-surface active:bg-neutral-100 disabled:opacity-40"
    >
      <Text className="font-sans-medium text-xl text-neutral-900">
        {symbol}
      </Text>
    </Pressable>
  );
}

/** Une ligne de facture, à cocher pour l'ajouter au stock. */
export function InvoiceItemRow({
  item,
  categories,
  isSelected,
  isSearching,
  isDisabled,
  onToggle,
  onEdit,
  onQuantityChange,
  onProductFormChange,
  onCategoryChange,
  onRetrySearch,
}: InvoiceItemRowProps): ReactElement {
  const isSelectable: boolean = canBeAdded(item) && !isDisabled;
  const imageUrl: string | null | undefined =
    item.externalProductData?.imageUrl;
  const details: string = [
    item.externalProductData?.brand,
    item.storageLocation,
    item.expiryDate ? `expire le ${formatFullDate(item.expiryDate)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="gap-3 rounded-lg border border-neutral-200 bg-surface p-3">
      <Pressable
        accessibilityLabel={item.detectedName}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isSelected, disabled: !isSelectable }}
        disabled={!isSelectable}
        onPress={onToggle}
        className="flex-row items-center gap-3"
      >
        <View
          className={`size-6 items-center justify-center rounded-sm border-2 ${
            isSelected
              ? 'border-accent-600 bg-accent-600'
              : isSelectable
                ? 'border-neutral-400 bg-surface'
                : 'border-neutral-200 bg-neutral-100'
          }`}
        >
          {isSelected && (
            <Text className="font-sans-bold text-sm text-surface">✓</Text>
          )}
        </View>
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            accessibilityIgnoresInvertColors
            resizeMode="contain"
            className="size-14 rounded-md bg-surface"
          />
        ) : (
          <View className="size-14 items-center justify-center rounded-md bg-brand-50">
            <Text className="font-sans-bold text-xl text-brand-800">
              {item.detectedName.trim().charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View className="flex-1 gap-0.5">
          <Text
            numberOfLines={2}
            className="font-sans-medium text-base text-neutral-900"
          >
            {item.detectedName}
          </Text>
          {details !== '' && (
            <Text
              numberOfLines={2}
              className="font-sans text-sm text-neutral-600"
            >
              {details}
            </Text>
          )}
        </View>
      </Pressable>

      <View className="flex-row items-center gap-2">
        <QuantityButton
          symbol="−"
          label={`Retirer un ${item.detectedName}`}
          isDisabled={isDisabled || item.quantity <= 1}
          onPress={(): void => onQuantityChange(item.quantity - 1)}
        />
        <Text
          accessibilityLabel={`Quantité : ${item.quantity}`}
          className="min-w-8 text-center font-sans-bold text-base text-neutral-900"
        >
          {item.quantity}
        </Text>
        <QuantityButton
          symbol="+"
          label={`Ajouter un ${item.detectedName}`}
          isDisabled={isDisabled}
          onPress={(): void => onQuantityChange(item.quantity + 1)}
        />
        <Pressable
          accessibilityLabel={`Modifier ${item.detectedName}`}
          accessibilityRole="button"
          disabled={isDisabled}
          onPress={onEdit}
          className="h-11 justify-center px-3"
        >
          <Text className="font-sans-medium text-sm text-accent-700">
            Modifier
          </Text>
        </Pressable>
        <Text className="flex-1 text-right font-sans-bold text-base text-neutral-900">
          {typeof item.totalPrice === 'number'
            ? formatCurrency(item.totalPrice)
            : 'Prix inconnu'}
        </Text>
      </View>

      {isLikelyUnavailable(item) && (
        <Text className="rounded-md bg-warning-50 p-3 font-sans text-sm text-warning-700">
          Facturé 0 € : il était sans doute indisponible. Cochez-le seulement si
          vous l’avez reçu.
        </Text>
      )}

      {hasSearchFailed(item) && (
        <View className="flex-row items-center gap-3 rounded-md bg-warning-50 p-3">
          <Text className="flex-1 font-sans text-sm text-warning-700">
            La recherche de ce produit n’a pas abouti.
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={isSearching || isDisabled}
            onPress={onRetrySearch}
            className="h-11 justify-center rounded-md border border-neutral-300 bg-surface px-4 active:bg-neutral-100"
          >
            <Text className="font-sans-medium text-sm text-neutral-900">
              {isSearching ? 'Recherche…' : 'Réessayer'}
            </Text>
          </Pressable>
        </View>
      )}

      {needsProductForm(item) && (
        <View className="gap-2">
          <Text className="font-sans text-sm text-neutral-700">
            Nous n’avons pas de fiche pour ce produit. De quel type est-il ?
          </Text>
          <View accessibilityRole="radiogroup" className="flex-row gap-2">
            {PRODUCT_FORM_OPTIONS.map(
              ({ value, label }): ReactElement => (
                <Choice
                  key={value}
                  label={label}
                  isActive={
                    item.productFormConfirmed === true &&
                    item.productForm === value
                  }
                  isDisabled={isDisabled}
                  onPress={(): void => onProductFormChange(value)}
                />
              ),
            )}
          </View>
        </View>
      )}

      {categories !== null && (
        <View className="gap-2">
          <Text className="font-sans text-sm text-neutral-700">
            Choisissez sa catégorie.
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View accessibilityRole="radiogroup" className="flex-row gap-2">
              {categories.map(
                ({ slug, name }: Category): ReactElement => (
                  <Choice
                    key={slug}
                    label={name}
                    isActive={item.category === slug}
                    isDisabled={isDisabled}
                    onPress={(): void => onCategoryChange(slug)}
                  />
                ),
              )}
            </View>
          </ScrollView>
        </View>
      )}
    </View>
  );
}
