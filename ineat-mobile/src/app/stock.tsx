import { useFocusEffect, useRouter } from 'expo-router';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { StockItemRow } from '@/components/stock-item-row';
import { getErrorMessage } from '@/lib/api';
import {
  getStorages,
  listStock,
  matchesSearch,
  NO_STORAGE_LABEL,
} from '@/lib/stock';
import type { StockItem } from '@/lib/stock';
import { STORAGE_LOCATIONS } from '@/lib/storage-locations';

const countProducts = (count: number): string =>
  `${count} ${count < 2 ? 'produit' : 'produits'}`;

export default function StockScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<StockItem[] | null>(null);
  const [now, setNow] = useState<Date>((): Date => new Date());
  const [search, setSearch] = useState<string>('');
  const [storage, setStorage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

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

  const refresh = async (): Promise<void> => {
    setIsRefreshing(true);
    await loadStock();
    setIsRefreshing(false);
  };

  const allItems: StockItem[] = items ?? [];
  // Seuls les lieux utilisés sont proposés.
  const usedStorages = new Set<string>(allItems.flatMap(getStorages));
  const storages: string[] = [...STORAGE_LOCATIONS, NO_STORAGE_LABEL].filter(
    (location: string): boolean => usedStorages.has(location),
  );
  // Un lieu vidé entre-temps ne doit pas masquer tout le stock.
  const activeStorage: string | null =
    storage !== null && usedStorages.has(storage) ? storage : null;
  const visibleItems: StockItem[] = allItems.filter(
    (item: StockItem): boolean =>
      matchesSearch(item, search.trim()) &&
      (activeStorage === null || getStorages(item).includes(activeStorage)),
  );

  const clearFilters = (): void => {
    setSearch('');
    setStorage(null);
  };

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <View className="h-12 flex-row items-center px-3">
        <Pressable
          accessibilityRole="button"
          onPress={(): void => router.back()}
          className="h-12 justify-center px-3"
        >
          <Text className="font-sans-medium text-base text-accent-700">
            Retour
          </Text>
        </Pressable>
      </View>

      <View className="gap-1 px-6 pb-3">
        <Text
          accessibilityRole="header"
          className="font-sans-bold text-3xl text-neutral-900"
        >
          Mon stock
        </Text>
        {allItems.length > 0 && (
          <Text className="font-sans text-base text-neutral-600">
            {visibleItems.length === allItems.length
              ? countProducts(allItems.length)
              : `${visibleItems.length} sur ${countProducts(allItems.length)}`}
          </Text>
        )}
      </View>

      {error !== null && (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mx-6 mb-3 rounded-md bg-danger-50 p-3"
        >
          <Text className="font-sans text-base text-danger-700">{error}</Text>
        </View>
      )}

      {items === null && (
        <View className="flex-1 items-center justify-center px-6">
          {error === null ? (
            <ActivityIndicator size="large" color="#1e7a4c" />
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={(): void => {
                setError(null);
                void loadStock();
              }}
              className="h-12 items-center justify-center rounded-md bg-accent-600 px-5 active:bg-accent-800"
            >
              <Text className="font-sans-medium text-base text-surface">
                Réessayer
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {allItems.length > 0 && (
        <View className="gap-3 pb-3">
          <TextInput
            accessibilityLabel="Rechercher un produit ou une marque"
            autoCorrect={false}
            clearButtonMode="while-editing"
            onChangeText={setSearch}
            placeholder="Rechercher un produit ou une marque"
            placeholderTextColorClassName="accent-neutral-500"
            returnKeyType="search"
            value={search}
            className="mx-4 h-12 rounded-md border border-neutral-400 bg-surface px-3 font-sans text-base text-neutral-900 focus:border-accent-700"
          />
          {storages.length > 1 && (
            <ScrollView
              horizontal
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="px-4"
            >
              <View accessibilityRole="radiogroup" className="flex-row gap-2">
                <Choice
                  label="Tout"
                  isActive={activeStorage === null}
                  isDisabled={false}
                  onPress={(): void => setStorage(null)}
                />
                {storages.map((location: string): ReactElement => (
                  <Choice
                    key={location}
                    label={location}
                    isActive={activeStorage === location}
                    isDisabled={false}
                    onPress={(): void => setStorage(location)}
                  />
                ))}
              </View>
            </ScrollView>
          )}
        </View>
      )}

      {items !== null && (
        <FlatList<StockItem>
          data={visibleItems}
          keyExtractor={(item: StockItem): string => item.id}
          keyboardShouldPersistTaps="handled"
          onRefresh={refresh}
          refreshing={isRefreshing}
          contentContainerStyle={{
            flexGrow: 1,
            gap: 12,
            paddingHorizontal: 16,
            paddingBottom: insets.bottom + 24,
          }}
          renderItem={({ item }: { item: StockItem }): ReactElement => (
            <StockItemRow
              item={item}
              now={now}
              onPress={(): void =>
                router.push({
                  pathname: '/product/[id]',
                  params: { id: item.product.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center gap-6 px-2 py-6">
              <View className="gap-2">
                <Text
                  accessibilityRole="header"
                  className="text-center font-sans-bold text-xl text-neutral-900"
                >
                  {items.length === 0
                    ? 'Votre frigo attend ses premières courses'
                    : 'Aucun produit ne correspond'}
                </Text>
                <Text className="text-center font-sans text-base text-neutral-600">
                  {items.length === 0
                    ? 'Récupérez vos courses, on surveille les dates pour vous.'
                    : 'Essayez un autre mot ou un autre rangement.'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={
                  items.length === 0
                    ? (): void => router.push('/carrefour')
                    : clearFilters
                }
                className="h-12 items-center justify-center rounded-md bg-accent-600 px-5 active:bg-accent-800"
              >
                <Text className="font-sans-medium text-base text-surface">
                  {items.length === 0
                    ? 'Récupérer mes courses Carrefour'
                    : 'Effacer les filtres'}
                </Text>
              </Pressable>
            </View>
          }
        />
      )}
    </View>
  );
}
