import { CameraView, useCameraPermissions } from 'expo-camera';
import type { BarcodeScanningResult, BarcodeSettings } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import Barcode from 'lucide-react-native/icons/barcode';
import Keyboard from 'lucide-react-native/icons/keyboard';
import X from 'lucide-react-native/icons/x';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { AppStateStatus } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { COLORS } from '@/lib/colors';
import { getBarcodeError } from '@/lib/add-product';

interface BarcodeCameraProps {
  isSearching: boolean;
  /** Échec de la recherche du dernier code scanné. */
  error: string | null;
  onRetry: () => void;
  onScan: (barcode: string) => void;
  onManualEntry: () => void;
  onClose: () => void;
}

const FRAME_HEIGHT = 160;
const SCANNER_SETTINGS: BarcodeSettings = {
  barcodeTypes: ['ean13', 'ean8', 'upc_a'],
};
const CORNERS: string[] = [
  '-left-1 -top-1 rounded-tl-md border-l-4 border-t-4',
  '-right-1 -top-1 rounded-tr-md border-r-4 border-t-4',
  '-bottom-1 -left-1 rounded-bl-md border-b-4 border-l-4',
  '-bottom-1 -right-1 rounded-br-md border-b-4 border-r-4',
];

/** Trait rouge qui parcourt le cadre tant que la caméra cherche un code. */
function ScanLine(): ReactElement {
  const [progress] = useState<Animated.Value>(() => new Animated.Value(0));

  useEffect((): (() => void) => {
    const move = (toValue: number): Animated.CompositeAnimation =>
      Animated.timing(progress, {
        toValue,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      });
    const animation = Animated.loop(Animated.sequence([move(1), move(0)]));
    animation.start();
    return (): void => animation.stop();
  }, [progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, FRAME_HEIGHT - 2],
  });
  return (
    <Animated.View style={[styles.scanLine, { transform: [{ translateY }] }]} />
  );
}

/** Caméra plein écran qui lit les codes-barres des produits. */
export function BarcodeCamera({
  isSearching,
  error,
  onRetry,
  onScan,
  onManualEntry,
  onClose,
}: BarcodeCameraProps): ReactElement {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission, refreshPermission] =
    useCameraPermissions();
  const [hasCameraFailed, setHasCameraFailed] = useState<boolean>(false);
  const [isReady, setIsReady] = useState<boolean>(false);
  // La caméra peut signaler le même code plusieurs fois avant le rendu suivant.
  const lastScanRef = useRef<string | null>(null);

  const canAsk: boolean =
    permission !== null && !permission.granted && permission.canAskAgain;

  // La demande du système s'ouvre d'elle-même à la première visite.
  const hasAskedRef = useRef<boolean>(false);
  useEffect((): void => {
    if (!canAsk || hasAskedRef.current) return;
    hasAskedRef.current = true;
    void requestPermission();
  }, [canAsk, requestPermission]);

  // L'accès a pu être donné dans les réglages du téléphone.
  useEffect((): (() => void) => {
    const subscription = AppState.addEventListener(
      'change',
      (state: AppStateStatus): void => {
        if (state === 'active') void refreshPermission();
      },
    );
    return (): void => subscription.remove();
  }, [refreshPermission]);

  const handleScan = ({ data }: BarcodeScanningResult): void => {
    if (lastScanRef.current !== null || getBarcodeError(data) !== null) return;
    lastScanRef.current = data;
    onScan(data);
  };

  const isDenied: boolean =
    permission !== null && permission.status === 'denied';

  if (isDenied || hasCameraFailed) {
    return (
      <View
        className="flex-1 justify-center bg-canvas px-4"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <View className="card gap-5 p-6">
          <View className="items-center gap-2">
            <View className="mb-2 size-12 items-center justify-center rounded-lg bg-danger-50">
              <Barcode size={24} color={COLORS.danger700} />
            </View>
            <Text
              accessibilityRole="header"
              className="type-h2 text-center text-neutral-900"
            >
              Caméra indisponible
            </Text>
            <Text className="text-center font-sans text-base text-neutral-700">
              {hasCameraFailed
                ? 'La caméra n’a pas démarré. Réessayez ou saisissez le code-barres.'
                : 'InEat a besoin de votre caméra pour lire les codes-barres. Vous pouvez aussi saisir le code à la main.'}
            </Text>
          </View>
          <View className="gap-2">
            <Button
              label={
                hasCameraFailed
                  ? 'Réessayer'
                  : canAsk
                    ? 'Autoriser la caméra'
                    : 'Ouvrir les réglages'
              }
              onPress={(): void => {
                if (hasCameraFailed) setHasCameraFailed(false);
                else if (canAsk) void requestPermission();
                else void Linking.openSettings();
              }}
            />
            <Button
              label="Saisie manuelle"
              icon={Keyboard}
              variant="secondary"
              onPress={onManualEntry}
            />
            <Button label="Annuler" variant="ghost" onPress={onClose} />
          </View>
        </View>
      </View>
    );
  }

  const isGranted: boolean = permission?.granted === true;
  const status: { title: string; detail: string } = isSearching
    ? { title: 'Produit détecté', detail: 'Recherche du produit…' }
    : isGranted && isReady
      ? {
          title: 'Placez le code-barres au centre',
          detail: 'Gardez le téléphone stable quelques secondes.',
        }
      : {
          title: 'Préparation de la caméra',
          detail: 'Lancement de la caméra…',
        };

  return (
    <View className="flex-1 bg-neutral-950">
      <StatusBar style="light" />
      {isGranted && (
        <CameraView
          autofocus="on"
          barcodeScannerSettings={SCANNER_SETTINGS}
          facing="back"
          onBarcodeScanned={
            isSearching || error !== null ? undefined : handleScan
          }
          onCameraReady={(): void => setIsReady(true)}
          onMountError={(): void => setHasCameraFailed(true)}
          style={StyleSheet.absoluteFill}
        />
      )}

      <View
        className="flex-1 justify-between px-4"
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(insets.bottom, 12) + 8,
        }}
      >
        <View className="flex-row items-center justify-between gap-3">
          <View className="rounded-lg bg-neutral-950/70 px-4 py-3">
            <View className="flex-row items-center gap-2">
              <Barcode size={20} color={COLORS.brand300} />
              <Text
                accessibilityRole="header"
                className="font-sans-semibold text-base text-surface"
              >
                Scanner un produit
              </Text>
            </View>
            <Text className="mt-1 font-sans text-xs text-surface/80">
              Alignez le code-barres dans le cadre
            </Text>
          </View>
          <Pressable
            accessibilityLabel="Fermer le scanner"
            accessibilityRole="button"
            onPress={onClose}
            className="size-11 items-center justify-center rounded-full bg-neutral-950/70 active:bg-neutral-950"
          >
            <X size={20} color={COLORS.surface} />
          </Pressable>
        </View>

        <View className="w-full max-w-[360px] self-center">
          <View className="h-40">
            {CORNERS.map((corner: string): ReactElement => (
              <View
                key={corner}
                className={`absolute size-10 border-surface ${corner}`}
              />
            ))}
            {isGranted && isReady && !isSearching && error === null && (
              <ScanLine />
            )}
          </View>

          {error === null ? (
            <View
              accessibilityLiveRegion="polite"
              className="mt-5 rounded-lg bg-neutral-950/70 px-4 py-3"
            >
              <Text className="text-center font-sans-semibold text-base text-surface">
                {status.title}
              </Text>
              <View className="mt-1 flex-row items-center justify-center gap-2">
                {(isSearching || !isReady) && (
                  <ActivityIndicator size="small" color={COLORS.surface} />
                )}
                <Text className="shrink font-sans text-sm text-surface/80">
                  {status.detail}
                </Text>
              </View>
            </View>
          ) : (
            <ErrorNotice message={error} onRetry={onRetry} className="mt-5" />
          )}
        </View>

        <View className="flex-row gap-3 rounded-lg bg-neutral-950/70 p-3">
          <Button
            label="Saisie manuelle"
            icon={Keyboard}
            variant="secondary"
            onPress={onManualEntry}
            className="flex-1"
          />
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            className="h-11 flex-row items-center justify-center gap-2 rounded-md border border-surface/30 px-4 active:bg-surface/20"
          >
            <X size={18} color={COLORS.surface} />
            <Text className="font-sans-medium text-base text-surface">
              Annuler
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scanLine: {
    position: 'absolute',
    left: 28,
    right: 28,
    top: 0,
    height: 2,
    borderRadius: 1,
    backgroundColor: COLORS.danger600,
  },
});
