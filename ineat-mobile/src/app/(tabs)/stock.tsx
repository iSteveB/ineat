import { useFocusEffect, useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import ArrowUpDown from 'lucide-react-native/icons/arrow-up-down';
import Heart from 'lucide-react-native/icons/heart';
import Package from 'lucide-react-native/icons/package';
import Plus from 'lucide-react-native/icons/plus';
import Refrigerator from 'lucide-react-native/icons/refrigerator';
import Search from 'lucide-react-native/icons/search';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import Snowflake from 'lucide-react-native/icons/snowflake';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { ErrorNotice } from '@/components/error-notice';
import { FilterChip } from '@/components/filter-chip';
import { useNavigationBarSpace } from '@/components/navigation-bar';
import { useProfile } from '@/components/profile-provider';
import { SelectionMark } from '@/components/selection-mark';
import { StockItemRow } from '@/components/stock-item-row';
import { StockSelectionBar } from '@/components/stock-selection-bar';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { countProducts, plural } from '@/lib/format';
import {
  getStorages,
  listStock,
  matchesSearch,
  removeStockItems,
  sortStock,
} from '@/lib/stock';
import type { StockItem, StockSort } from '@/lib/stock';
import { getPaywallHref } from '@/lib/paywall';
import { canStartTrial } from '@/lib/subscription';
import { useAndroidBack } from '@/lib/use-android-back';
import { KeyboardSpace } from '@/components/keyboard-space';

type StorageFilter = 'ALL' | 'FRESH' | 'FREEZER' | 'PANTRY';

const FILTERS: { id: StorageFilter; label: string; icon: LucideIcon }[] = [
  { id: 'ALL', label: 'Tout', icon: Package },
  { id: 'FRESH', label: 'Frais', icon: Refrigerator },
  { id: 'FREEZER', label: 'Surgelé', icon: Snowflake },
  { id: 'PANTRY', label: 'Épicerie', icon: ShoppingBasket },
];

const SORTS: { id: StockSort; label: string }[] = [
  { id: 'EXPIRY', label: 'Date limite' },
  { id: 'RECENT', label: 'Ajout récent' },
  { id: 'NAME_ASC', label: 'De A à Z' },
  { id: 'NAME_DESC', label: 'De Z à A' },
];

/** Tout ce qui n'est ni au frais ni surgelé compte comme de l'épicerie. */
const toStorageFilter = (storage: string): StorageFilter => {
  if (storage === 'Réfrigérateur') return 'FRESH';
  return storage === 'Congélateur' ? 'FREEZER' : 'PANTRY';
};

/** Catégories présentes dans le stock, par nom. */
const getCategories = (items: StockItem[]): [string, string][] =>
  [
    ...new Map<string, string>(
      items.flatMap(({ product: { category } }: StockItem) =>
        category ? [[category.slug, category.name] as const] : [],
      ),
    ),
  ].sort(([, first], [, second]): number => first.localeCompare(second, 'fr'));

export default function StockScreen(): ReactElement {
  const router = useRouter();
  const bottomSpace: number = useNavigationBarSpace();
  const { profile } = useProfile();
  const [items, setItems] = useState<StockItem[] | null>(null);
  const [now, setNow] = useState<Date>((): Date => new Date());
  const [search, setSearch] = useState<string>('');
  const [storage, setStorage] = useState<StorageFilter>('ALL');
  const [category, setCategory] = useState<string | null>(null);
  const [isFavoriteOnly, setIsFavoriteOnly] = useState<boolean>(false);
  const [sort, setSort] = useState<StockSort>('EXPIRY');
  const [openPanel, setOpenPanel] = useState<'FILTERS' | 'SORT' | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  /** Identifiants des produits cochés, `null` hors sélection. */
  const [selection, setSelection] = useState<ReadonlySet<string> | null>(null);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [isRemoving, setIsRemoving] = useState<boolean>(false);
  const [removalError, setRemovalError] = useState<string | null>(null);
  const isSelecting: boolean = selection !== null;

  const loadStock = useCallback(async (): Promise<void> => {
    try {
      setItems(await listStock());
      setNow(new Date());
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, []);

  useFocusEffect(
    useCallback((): void => {
      void loadStock();
    }, [loadStock]),
  );

  const cancelSelection = useCallback((): void => setSelection(null), []);
  useAndroidBack(isSelecting, cancelSelection);
  // Quitter l'écran annule aussi la sélection.
  useFocusEffect(
    useCallback((): (() => void) => cancelSelection, [cancelSelection]),
  );

  const refresh = async (): Promise<void> => {
    setIsRefreshing(true);
    await loadStock();
    setIsRefreshing(false);
  };

  const allItems: StockItem[] = items ?? [];
  const categories: [string, string][] = getCategories(allItems);
  // Une catégorie vidée entre-temps ne doit pas masquer tout le stock.
  const activeCategory: string | null = categories.some(
    ([slug]: [string, string]): boolean => slug === category,
  )
    ? category
    : null;
  const matchingItems: StockItem[] = allItems.filter(
    (item: StockItem): boolean =>
      matchesSearch(item, search.trim()) &&
      (storage === 'ALL' ||
        getStorages(item).map(toStorageFilter).includes(storage)) &&
      (activeCategory === null ||
        item.product.category?.slug === activeCategory) &&
      (!isFavoriteOnly || item.isFavorite),
  );
  const visibleItems: StockItem[] = sortStock(matchingItems, sort);
  const isFiltered: boolean =
    search.trim() !== '' ||
    storage !== 'ALL' ||
    activeCategory !== null ||
    isFavoriteOnly;

  // Un produit disparu du stock entre-temps ne compte plus.
  const selectedItems: StockItem[] = allItems.filter(
    ({ product }: StockItem): boolean => selection?.has(product.id) ?? false,
  );
  const hiddenCount: number = selectedItems.filter(
    (item: StockItem): boolean => !visibleItems.includes(item),
  ).length;
  const areAllSelected: boolean = visibleItems.every(
    ({ product }: StockItem): boolean => selection?.has(product.id) ?? false,
  );

  const setSelected = (changed: StockItem[], isSelected: boolean): void => {
    const next = new Set<string>(selection);
    for (const { product } of changed) {
      if (isSelected) next.add(product.id);
      else next.delete(product.id);
    }
    setSelection(next);
  };

  const openConfirmation = (): void => {
    setRemovalError(null);
    setIsConfirming(true);
  };

  const removeSelection = async (): Promise<void> => {
    setIsRemoving(true);
    setRemovalError(null);
    try {
      await removeStockItems(selectedItems);
      setItems(
        allItems.filter(
          (item: StockItem): boolean => !selectedItems.includes(item),
        ),
      );
      setIsConfirming(false);
      cancelSelection();
      void loadStock();
    } catch (removeError) {
      setRemovalError(getErrorMessage(removeError));
    } finally {
      setIsRemoving(false);
    }
  };

  const getRemovalDescription = (): string => {
    const count: number = selectedItems.length;
    const hidden: string =
      hiddenCount === 0
        ? ''
        : ` ${plural(hiddenCount, 'Un de ces produits est masqué', `${hiddenCount} de ces produits sont masqués`)} par vos filtres.`;
    return `${plural(count, 'Ce produit sera retiré', 'Ces produits seront retirés')} de votre stock.${hidden} Vous ne pourrez pas annuler.`;
  };

  const togglePanel = (panel: 'FILTERS' | 'SORT'): void =>
    setOpenPanel(openPanel === panel ? null : panel);

  const sortLabel: string =
    SORTS.find(({ id }): boolean => id === sort)?.label ?? '';

  const clearFilters = (): void => {
    setSearch('');
    setStorage('ALL');
    setCategory(null);
    setIsFavoriteOnly(false);
  };

  const getCountLabel = (): string => {
    const total: string = countProducts(allItems.length);
    if (isFiltered)
      return `${countProducts(visibleItems.length)} sur ${allItems.length}`;
    return profile === null
      ? total
      : `${total} sur ${profile.capabilities.inventoryLimit}`;
  };

  // Un élément et non un composant : sinon la recherche perdrait le clavier.
  const header: ReactElement = (
    <View className="gap-4 pb-4">
      <View>
        <Text accessibilityRole="header" className="type-h1 text-neutral-900">
          Mon stock
        </Text>
        {items !== null && (
          <Text
            accessibilityLiveRegion="polite"
            className="font-sans text-sm text-neutral-600"
          >
            {getCountLabel()}
            {allItems.length > 0 &&
              ` · Tri : ${sortLabel.charAt(0).toLowerCase()}${sortLabel.slice(1)}`}
          </Text>
        )}
      </View>

      {error !== null && (
        <ErrorNotice
          message={error}
          onRetry={(): void => {
            setError(null);
            void loadStock();
          }}
        />
      )}

      {profile?.effectivePlan === 'FREE' &&
        allItems.length >= profile.capabilities.inventoryLimit && (
          <View className="gap-3 rounded-lg bg-warning-50 p-4">
            <View className="gap-0.5">
              <Text className="font-sans-semibold text-base text-neutral-900">
                Votre stock est plein
              </Text>
              <Text className="font-sans text-sm text-neutral-700">
                {`La formule gratuite s’arrête à ${profile.capabilities.inventoryLimit} produits. Retirez-en quelques-uns, ou passez à 500 avec Premium.`}
              </Text>
            </View>
            <Button
              label={
                canStartTrial(profile)
                  ? 'Essayer Premium gratuitement'
                  : 'Passer à Premium'
              }
              icon={Sparkles}
              onPress={(): void =>
                router.push(getPaywallHref(profile, 'STOCK'))
              }
            />
          </View>
        )}

      {allItems.length > 0 && (
        <>
          <View className="h-12 flex-row items-center gap-2.5 rounded-md border border-neutral-400 bg-surface pl-3.5 shadow-xs">
            <Search size={20} color={COLORS.neutral600} />
            <TextInput
              accessibilityLabel="Rechercher un produit ou une marque"
              autoCorrect={false}
              onChangeText={setSearch}
              placeholder="Rechercher un produit ou une marque…"
              placeholderTextColorClassName="accent-neutral-500"
              returnKeyType="search"
              value={search}
              className="h-full flex-1 font-sans text-base text-neutral-900"
            />
            {search !== '' && (
              <Pressable
                accessibilityLabel="Effacer la recherche"
                accessibilityRole="button"
                onPress={(): void => setSearch('')}
                className="size-11 items-center justify-center active:opacity-60"
              >
                <X size={20} color={COLORS.neutral600} />
              </Pressable>
            )}
          </View>

          <ScrollView
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            className="-mx-4 grow-0"
            contentContainerClassName="px-4 py-1"
          >
            <View
              accessibilityLabel="Lieu de stockage"
              accessibilityRole="radiogroup"
              className="flex-row gap-2"
            >
              {FILTERS.map(({ id, label, icon }): ReactElement => (
                <FilterChip
                  key={id}
                  label={label}
                  icon={icon}
                  isActive={storage === id}
                  onPress={(): void => setStorage(id)}
                />
              ))}
            </View>
          </ScrollView>

          <View className="flex-row flex-wrap gap-2">
            <Button
              label={activeCategory === null ? 'Filtres' : 'Filtres (1)'}
              icon={SlidersHorizontal}
              variant="secondary"
              onPress={(): void => togglePanel('FILTERS')}
            />
            <Button
              label="Trier"
              icon={ArrowUpDown}
              variant="secondary"
              onPress={(): void => togglePanel('SORT')}
            />
            <Pressable
              accessibilityLabel="Favoris"
              accessibilityRole="switch"
              accessibilityState={{ checked: isFavoriteOnly }}
              onPress={(): void => setIsFavoriteOnly(!isFavoriteOnly)}
              className={`size-11 items-center justify-center rounded-md border shadow-xs ${
                isFavoriteOnly
                  ? 'border-danger-600 bg-danger-50'
                  : 'border-neutral-300 bg-surface active:bg-neutral-100'
              }`}
            >
              <Heart
                size={20}
                color={isFavoriteOnly ? COLORS.danger700 : COLORS.neutral900}
                fill={isFavoriteOnly ? COLORS.danger700 : 'none'}
              />
            </Pressable>
            {visibleItems.length > 0 &&
              (isSelecting ? (
                <Pressable
                  accessibilityLabel="Tout sélectionner"
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: areAllSelected }}
                  onPress={(): void =>
                    setSelected(visibleItems, !areAllSelected)
                  }
                  className="h-11 flex-row items-center gap-2 rounded-md border border-neutral-300 bg-surface px-3 active:bg-neutral-100"
                >
                  <SelectionMark isSelected={areAllSelected} />
                  <Text className="font-sans-medium text-sm text-neutral-900">
                    Tout sélectionner
                  </Text>
                </Pressable>
              ) : (
                <Button
                  label="Supprimer des produits"
                  icon={Trash2}
                  variant="secondary"
                  isIconOnly
                  onPress={(): void => setSelection(new Set<string>())}
                  className="ml-auto"
                />
              ))}
          </View>

          {openPanel === 'SORT' && (
            <View className="card gap-3 p-4">
              <Text className="font-sans-medium text-sm text-neutral-900">
                Trier par
              </Text>
              <View
                accessibilityLabel="Trier par"
                accessibilityRole="radiogroup"
                className="flex-row flex-wrap gap-2"
              >
                {SORTS.map(({ id, label }): ReactElement => (
                  <FilterChip
                    key={id}
                    label={label}
                    isActive={sort === id}
                    onPress={(): void => setSort(id)}
                  />
                ))}
              </View>
            </View>
          )}

          {openPanel === 'FILTERS' && (
            <View className="card gap-3 p-4">
              <Text className="font-sans-medium text-sm text-neutral-900">
                Catégorie de produit
              </Text>
              <View
                accessibilityRole="radiogroup"
                className="flex-row flex-wrap gap-2"
              >
                <FilterChip
                  label="Toutes"
                  isActive={activeCategory === null}
                  onPress={(): void => setCategory(null)}
                />
                {categories.map(
                  ([slug, name]: [string, string]): ReactElement => (
                    <FilterChip
                      key={slug}
                      label={name}
                      isActive={activeCategory === slug}
                      onPress={(): void => setCategory(slug)}
                    />
                  ),
                )}
              </View>
            </View>
          )}
        </>
      )}
    </View>
  );

  const renderEmpty = (): ReactElement | undefined => {
    if (items === null) {
      return error === null ? (
        <ActivityIndicator
          size="large"
          color={COLORS.accent600}
          className="py-16"
        />
      ) : undefined;
    }
    if (items.length === 0) {
      return (
        <EmptyState
          icon={Package}
          title="Votre frigo attend ses premières courses"
          description="Ajoutez vos courses, on surveille les dates pour vous."
        >
          <Button
            label="Ajouter un produit"
            icon={Plus}
            onPress={(): void => router.push('/ajouter')}
            className="mt-2"
          />
        </EmptyState>
      );
    }
    const hasNoFavorite: boolean = !allItems.some(
      ({ isFavorite }: StockItem): boolean => isFavorite,
    );
    return (
      <EmptyState
        icon={isFavoriteOnly ? Heart : Package}
        title={
          isFavoriteOnly && hasNoFavorite
            ? 'Pas encore de favoris'
            : 'Aucun produit ne correspond'
        }
        description={
          isFavoriteOnly && hasNoFavorite
            ? 'Touchez le cœur sur la fiche d’un produit pour le retrouver ici.'
            : 'Essayez un autre mot ou retirez un filtre.'
        }
      >
        <Button
          label="Effacer les filtres"
          variant="secondary"
          onPress={clearFilters}
          className="mt-2"
        />
      </EmptyState>
    );
  };

  return (
    <KeyboardSpace>
      <FlatList<StockItem>
        data={visibleItems}
        keyExtractor={(item: StockItem): string => item.id}
        keyboardShouldPersistTaps="handled"
        onRefresh={refresh}
        refreshing={isRefreshing}
        className="flex-1 bg-canvas"
        contentContainerStyle={{
          padding: 16,
          paddingBottom: isSelecting ? 16 : bottomSpace,
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={renderEmpty()}
        renderItem={({ item }: { item: StockItem }): ReactElement => (
          <View className="pb-3">
            <StockItemRow
              item={item}
              now={now}
              isSelected={selection?.has(item.product.id)}
              onPress={(): void => {
                if (selection !== null) {
                  setSelected([item], !selection.has(item.product.id));
                  return;
                }
                router.push({
                  pathname: '/product/[id]',
                  params: { id: item.product.id },
                });
              }}
            />
          </View>
        )}
      />
      {isSelecting && (
        <View
          className="bg-canvas px-4 pt-2"
          style={{ paddingBottom: bottomSpace }}
        >
          <StockSelectionBar
            selectedCount={selectedItems.length}
            onCancel={cancelSelection}
            onRemove={openConfirmation}
          />
        </View>
      )}
      <ConfirmDialog
        isOpen={isConfirming}
        title={`Supprimer ${countProducts(selectedItems.length)} ?`}
        description={getRemovalDescription()}
        confirmLabel="Supprimer"
        busyLabel="Suppression…"
        isBusy={isRemoving}
        error={removalError}
        onConfirm={(): void => void removeSelection()}
        onCancel={(): void => setIsConfirming(false)}
      />
    </KeyboardSpace>
  );
}
