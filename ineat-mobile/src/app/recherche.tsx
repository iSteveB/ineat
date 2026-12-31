import { Stack } from 'expo-router';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import Package from 'lucide-react-native/icons/package';
import Plus from 'lucide-react-native/icons/plus';
import Search from 'lucide-react-native/icons/search';
import X from 'lucide-react-native/icons/x';
import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AddProductForm } from '@/components/add-product-form';
import { AddedProductCard } from '@/components/added-product-card';
import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { FoundProductRow } from '@/components/found-product-row';
import { WidgetCard } from '@/components/widget-card';
import {
  addProduct,
  createBlankProduct,
  getBarcodeError,
  searchProducts,
  toProductDraft,
} from '@/lib/add-product';
import type {
  AddedItem,
  FoundProduct,
  NewStockItem,
  ProductDraft,
} from '@/lib/add-product';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import { listCategories } from '@/lib/invoice-review';
import type { Category } from '@/lib/invoice-review';
import { useAndroidBack } from '@/lib/use-android-back';
import { useBottomInset } from '@/lib/use-keyboard';
import { KeyboardSpace } from '@/components/keyboard-space';

const MIN_SEARCH_LENGTH = 2;
const SEARCH_DELAY_MS = 300;

type Step =
  | { name: 'search' }
  | { name: 'form'; product: ProductDraft; initialName: string }
  | { name: 'added'; item: AddedItem };

/** Réponse à une recherche précise, ignorée si le texte a changé depuis. */
interface SearchResponse {
  query: string;
  products: FoundProduct[];
  error: string | null;
}

export default function SearchProductScreen(): ReactElement {
  const bottomInset: number = useBottomInset();
  const [step, setStep] = useState<Step>({ name: 'search' });
  const [text, setText] = useState<string>('');
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [attempt, setAttempt] = useState<number>(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isPreparing, setIsPreparing] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const query: string = text.trim();
  const canSearch: boolean = query.length >= MIN_SEARCH_LENGTH;
  const current: SearchResponse | null =
    canSearch && response?.query === query ? response : null;
  const isLoading: boolean = canSearch && current === null;

  useEffect((): (() => void) | undefined => {
    if (!canSearch) return undefined;
    let isCancelled = false;
    const timer = setTimeout(async (): Promise<void> => {
      let nextResponse: SearchResponse;
      try {
        const products: FoundProduct[] = await searchProducts(query);
        nextResponse = { query, products, error: null };
      } catch (error) {
        nextResponse = { query, products: [], error: getErrorMessage(error) };
      }
      if (!isCancelled) setResponse(nextResponse);
    }, SEARCH_DELAY_MS);
    return (): void => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [canSearch, query, attempt]);

  const backToSearch = useCallback((): void => setStep({ name: 'search' }), []);
  useAndroidBack(step.name === 'form', backToSearch);

  const createProduct = async (): Promise<void> => {
    setCreateError(null);
    setIsPreparing(true);
    try {
      if (categories.length === 0) setCategories(await listCategories());
      // Un code-barres saisi dans la recherche n'est pas un nom.
      const isBarcode: boolean = getBarcodeError(query) === null;
      setStep({
        name: 'form',
        product: createBlankProduct(isBarcode ? query : null),
        initialName: isBarcode ? '' : query,
      });
    } catch (error) {
      setCreateError(getErrorMessage(error));
    } finally {
      setIsPreparing(false);
    }
  };

  if (step.name === 'form') {
    const { product, initialName } = step;
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <AddProductForm
          product={product}
          categories={categories}
          initialName={initialName}
          backLabel="Retour à la recherche"
          onBack={backToSearch}
          onSubmit={async (item: NewStockItem): Promise<void> =>
            setStep({ name: 'added', item: await addProduct(product, item) })
          }
        />
      </>
    );
  }

  const createButton = (label: string): ReactElement => (
    <View className="gap-3">
      {createError !== null && <ErrorNotice message={createError} />}
      <Button
        label={label}
        icon={current === null ? Package : Plus}
        variant="secondary"
        isBusy={isPreparing}
        onPress={(): void => void createProduct()}
        className="self-center"
      />
    </View>
  );

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        className="flex-1 bg-canvas"
        contentContainerClassName={`gap-4 p-4 ${step.name === 'added' ? 'grow justify-center' : ''}`}
        contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      >
        <Stack.Screen options={{ headerShown: true }} />
        {step.name === 'added' ? (
          <AddedProductCard
            item={step.item}
            nextLabel="Ajouter un autre produit"
            nextIcon={Plus}
            onNext={(): void => {
              setText('');
              backToSearch();
            }}
          />
        ) : (
          <>
            <BackLink label="Retour" />
            <View>
              <Text
                accessibilityRole="header"
                className="type-h1 text-neutral-900"
              >
                Ajout manuel
              </Text>
              <Text className="font-sans text-base text-neutral-600">
                Recherchez le produit, ou créez-le s’il n’existe pas.
              </Text>
            </View>

            <WidgetCard title="Rechercher un produit">
              <View className="h-12 flex-row items-center gap-2.5 rounded-md border border-neutral-400 bg-surface pl-3.5 shadow-xs">
                {isLoading ? (
                  <ActivityIndicator size="small" color={COLORS.neutral600} />
                ) : (
                  <Search size={20} color={COLORS.neutral600} />
                )}
                <TextInput
                  accessibilityLabel="Rechercher un produit"
                  autoCorrect={false}
                  autoFocus
                  onChangeText={setText}
                  returnKeyType="search"
                  value={text}
                  className="h-full flex-1 font-sans text-base text-neutral-900"
                />
                {text !== '' && (
                  <Pressable
                    accessibilityLabel="Effacer la recherche"
                    accessibilityRole="button"
                    onPress={(): void => setText('')}
                    className="size-11 items-center justify-center active:opacity-60"
                  >
                    <X size={20} color={COLORS.neutral600} />
                  </Pressable>
                )}
              </View>
              <Text className="mt-2 font-sans text-sm text-neutral-600">
                {query !== '' && !canSearch
                  ? 'Entrez au moins 2 caractères.'
                  : 'Nom, marque ou code-barres.'}
              </Text>
            </WidgetCard>

            {current !== null && current.error !== null && (
              <ErrorNotice
                message={current.error}
                onRetry={(): void => {
                  setResponse(null);
                  setAttempt(attempt + 1);
                }}
              />
            )}

            {current !== null && current.products.length > 0 && (
              <>
                <View className="gap-3">
                  {current.products.map(
                    (product: FoundProduct): ReactElement => (
                      <FoundProductRow
                        key={product.id}
                        product={product}
                        onPress={(): void =>
                          setStep({
                            name: 'form',
                            product: toProductDraft(product),
                            initialName: '',
                          })
                        }
                      />
                    ),
                  )}
                </View>
                <Text className="text-center font-sans text-sm text-neutral-600">
                  {`${current.products.length} ${plural(current.products.length, 'produit trouvé', 'produits trouvés')}`}
                </Text>
                {createButton('Créer un nouveau produit')}
              </>
            )}

            {current !== null &&
              current.error === null &&
              current.products.length === 0 && (
                <View
                  accessibilityLiveRegion="polite"
                  className="gap-3 rounded-md bg-warning-50 p-4"
                >
                  <View className="flex-row gap-2">
                    <View className="pt-0.5">
                      <CircleAlert size={18} color={COLORS.warning700} />
                    </View>
                    <Text className="flex-1 font-sans text-base text-neutral-900">
                      {`Aucun produit trouvé pour « ${query} ».`}
                    </Text>
                  </View>
                  {createButton('Créer ce produit')}
                </View>
              )}

            {query === '' && (
              <View className="card items-center gap-3 px-6 py-10">
                <View className="size-14 items-center justify-center rounded-lg bg-accent-50">
                  <Search size={28} color={COLORS.accent800} />
                </View>
                <Text
                  accessibilityRole="header"
                  className="type-h3 text-center text-neutral-900"
                >
                  Commencez par rechercher
                </Text>
                <Text className="text-center font-sans text-sm text-neutral-700">
                  Si le produit existe déjà, il suffira d’indiquer la quantité
                  et la date. Sinon, vous pourrez le créer.
                </Text>
                {createButton('Créer directement un produit')}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </KeyboardSpace>
  );
}
