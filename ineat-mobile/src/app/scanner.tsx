import { useRouter } from 'expo-router';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Plus from 'lucide-react-native/icons/plus';
import ScanLine from 'lucide-react-native/icons/scan-line';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Text,
  Vibration,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddProductForm } from '@/components/add-product-form';
import { AddedProductCard } from '@/components/added-product-card';
import { BarcodeCamera } from '@/components/barcode-camera';
import { Button } from '@/components/button';
import { ManualBarcodeForm } from '@/components/manual-barcode-form';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { listCategories } from '@/lib/invoice-review';
import type { Category } from '@/lib/invoice-review';
import {
  addProduct,
  createBlankProduct,
  findProductByBarcode,
} from '@/lib/add-product';
import type { AddedItem, NewStockItem, ProductDraft } from '@/lib/add-product';
import { useAndroidBack } from '@/lib/use-android-back';
import { useBottomInset } from '@/lib/use-keyboard';
import { KeyboardSpace } from '@/components/keyboard-space';

const CONTRIBUTE_URL = 'https://fr.openfoodfacts.org/contribuer';

type Step =
  | { name: 'camera' }
  | { name: 'manual' }
  | { name: 'unknown'; barcode: string }
  | { name: 'form'; product: ProductDraft }
  | { name: 'added'; item: AddedItem };

export default function ScannerScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomInset: number = useBottomInset();
  const [step, setStep] = useState<Step>({ name: 'camera' });
  /** Dernier code cherché, gardé pour réessayer. */
  const [barcode, setBarcode] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  // Une réponse tardive ne doit pas changer l'écran après un retour.
  const searchIdRef = useRef<number>(0);

  const close = (): void => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const goTo = (nextStep: Step): void => {
    searchIdRef.current += 1;
    setIsSearching(false);
    setError(null);
    setStep(nextStep);
  };

  const scanAgain = (): void => {
    setBarcode('');
    goTo({ name: 'camera' });
  };

  const search = async (nextBarcode: string): Promise<void> => {
    searchIdRef.current += 1;
    const searchId: number = searchIdRef.current;
    setBarcode(nextBarcode);
    setError(null);
    setIsSearching(true);
    try {
      const [product, nextCategories] = await Promise.all([
        findProductByBarcode(nextBarcode),
        categories.length > 0 ? categories : listCategories(),
      ]);
      if (searchId !== searchIdRef.current) return;
      setCategories(nextCategories);
      goTo(
        product === null
          ? { name: 'unknown', barcode: nextBarcode }
          : { name: 'form', product },
      );
    } catch (searchError) {
      if (searchId !== searchIdRef.current) return;
      setError(getErrorMessage(searchError));
      setIsSearching(false);
    }
  };

  const handleScan = (scannedBarcode: string): void => {
    Vibration.vibrate(100);
    void search(scannedBarcode);
  };

  // Le bouton retour d'Android ramène d'abord au scan.
  useAndroidBack(
    step.name === 'manual' || step.name === 'unknown' || step.name === 'form',
    scanAgain,
  );

  if (step.name === 'camera') {
    return (
      <BarcodeCamera
        isSearching={isSearching}
        error={error}
        onRetry={(): void => void search(barcode)}
        onScan={handleScan}
        onManualEntry={(): void => goTo({ name: 'manual' })}
        onClose={close}
      />
    );
  }

  if (step.name === 'form') {
    const { product } = step;
    return (
      <AddProductForm
        key={product.barcode}
        product={product}
        categories={categories}
        backLabel="Revenir au scan"
        onBack={scanAgain}
        onSubmit={async (item: NewStockItem): Promise<void> =>
          goTo({ name: 'added', item: await addProduct(product, item) })
        }
      />
    );
  }

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow justify-center px-4"
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: bottomInset + 16,
        }}
      >
        {step.name === 'manual' && (
          <View className="gap-3">
            <ManualBarcodeForm
              initialBarcode={barcode}
              isSearching={isSearching}
              error={error}
              onSearch={(nextBarcode: string): void => void search(nextBarcode)}
              onBackToCamera={scanAgain}
            />
            <Button label="Annuler" variant="ghost" onPress={close} />
          </View>
        )}

        {step.name === 'unknown' && (
          <View className="card gap-5 p-6">
            <View className="items-center gap-2">
              <View className="mb-2 size-14 items-center justify-center rounded-lg bg-warning-50">
                <TriangleAlert size={28} color={COLORS.warning700} />
              </View>
              <Text
                accessibilityRole="header"
                className="type-h2 text-center text-neutral-900"
              >
                Ce produit nous est inconnu
              </Text>
              <Text className="text-center font-sans text-base text-neutral-700">
                Pas de panique : créez-le en quelques secondes, il sera reconnu
                la prochaine fois.
              </Text>
              <View className="mt-2 rounded-md bg-neutral-50 px-3 py-2">
                <Text className="font-sans-medium text-sm text-neutral-700">
                  {`Code-barres : ${step.barcode}`}
                </Text>
              </View>
            </View>
            <View className="gap-2">
              <Button
                label="Créer ce produit"
                icon={Plus}
                onPress={(): void =>
                  goTo({
                    name: 'form',
                    product: createBlankProduct(step.barcode),
                  })
                }
              />
              <Button
                label="Scanner un autre produit"
                icon={ScanLine}
                variant="secondary"
                onPress={scanAgain}
              />
            </View>
            <View className="items-center gap-1 border-t border-neutral-200 pt-4">
              <Text className="text-center font-sans text-sm text-neutral-600">
                Envie d’aider ? Ajoutez ce produit à Open Food Facts, la base
                collaborative qui alimente InEat.
              </Text>
              <Pressable
                accessibilityRole="link"
                onPress={(): void => void Linking.openURL(CONTRIBUTE_URL)}
                className="h-11 flex-row items-center gap-2 px-2 active:opacity-60"
              >
                <ExternalLink size={16} color={COLORS.brand800} />
                <Text className="font-sans-medium text-sm text-brand-800">
                  Contribuer à Open Food Facts
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {step.name === 'added' && (
          <AddedProductCard
            item={step.item}
            nextLabel="Scanner un autre produit"
            nextIcon={ScanLine}
            onNext={scanAgain}
          />
        )}
      </ScrollView>
    </KeyboardSpace>
  );
}
