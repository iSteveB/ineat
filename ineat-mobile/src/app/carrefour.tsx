import { useRouter } from 'expo-router';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import FileText from 'lucide-react-native/icons/file-text';
import ListChecks from 'lucide-react-native/icons/list-checks';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type {
  WebViewMessageEvent,
  WebViewNavigation,
} from 'react-native-webview';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { ApiError, getErrorMessage } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import {
  buildDownloadScript,
  CARREFOUR_PURCHASES_URL,
  decodeBase64,
  identifyPage,
  LIST_INVOICES_SCRIPT,
  loadKnownInvoices,
  parseCarrefourMessage,
  saveKnownInvoices,
} from '@/lib/carrefour';
import type { CarrefourMessage, CarrefourPage } from '@/lib/carrefour';
import { COLORS } from '@/lib/colors';
import { importInvoicePdf, waitForInvoice } from '@/lib/invoices';
import type { ImportedInvoice } from '@/lib/invoices';

type Phase =
  | 'loading'
  | 'intro'
  | 'opening'
  | 'login'
  | 'listing'
  | 'importing'
  | 'done'
  | 'attention';

interface PendingDownload {
  key: string;
  resolve: (base64: string | null) => void;
}

const PAGE_TIMEOUT_MS = 60_000;
const MAX_IMPORTS_PER_VISIT = 5;

const TITLES: Record<Phase, string> = {
  loading: 'Carrefour',
  intro: 'Liez votre compte Carrefour',
  opening: 'Ouverture de Carrefour…',
  login: 'Connectez-vous à Carrefour',
  listing: 'Recherche de vos factures…',
  importing: 'Import de vos courses…',
  done: 'Vos courses Carrefour',
  attention: 'Vérifiez la page Carrefour',
};

const describeStage = (stage: string): string => {
  if (stage === 'ENRICHING') return 'Recherche des informations produits…';
  return 'Lecture de la facture…';
};

const describeImports = (invoices: ImportedInvoice[]): string => {
  if (invoices.length === 0) return 'Aucune nouvelle facture pour le moment.';
  const label: string =
    invoices.length === 1
      ? '1 facture importée'
      : `${invoices.length} factures importées`;
  const itemCount: number = invoices.reduce(
    (total: number, invoice: ImportedInvoice): number =>
      total + invoice.items.length,
    0,
  );
  if (itemCount === 0) return `${label}, aucun produit détecté.`;
  return `${label}, ${itemCount} ${itemCount === 1 ? 'produit détecté' : 'produits détectés'}.`;
};

export default function CarrefourScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: session } = authClient.useSession();
  const userId: string | undefined = session?.user.id;

  const webViewRef = useRef<WebView<object>>(null);
  const isMountedRef = useRef<boolean>(true);
  const isListingRef = useRef<boolean>(false);
  const downloadRef = useRef<PendingDownload | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [visit, setVisit] = useState<number>(0);
  const [progress, setProgress] = useState<string>('');
  const [step, setStep] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [importedIds, setImportedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect((): (() => void) => {
    isMountedRef.current = true;
    return (): void => {
      isMountedRef.current = false;
      downloadRef.current?.resolve(null);
    };
  }, []);

  useEffect((): void => {
    if (userId === undefined) return;
    const chooseFirstPhase = async (): Promise<void> => {
      const known: string[] | null = await loadKnownInvoices(userId).catch(
        (): null => null,
      );
      setPhase(known === null ? 'intro' : 'opening');
    };
    void chooseFirstPhase();
  }, [userId]);

  // Si rien n'aboutit, la page Carrefour est montrée au lieu de tourner sans fin.
  useEffect((): (() => void) | undefined => {
    if (phase !== 'opening' && phase !== 'listing') return undefined;
    const timer = setTimeout((): void => {
      isListingRef.current = false;
      setPhase('attention');
    }, PAGE_TIMEOUT_MS);
    return (): void => clearTimeout(timer);
  }, [phase]);

  const downloadInvoice = (key: string): Promise<string | null> =>
    new Promise<string | null>(
      (resolve: (base64: string | null) => void): void => {
        const finish = (base64: string | null): void => {
          clearTimeout(timer);
          downloadRef.current = null;
          resolve(base64);
        };
        const timer = setTimeout((): void => finish(null), PAGE_TIMEOUT_MS);
        downloadRef.current = { key, resolve: finish };
        webViewRef.current?.injectJavaScript(buildDownloadScript(key));
      },
    );

  const importInvoices = async (keys: string[]): Promise<void> => {
    if (userId === undefined) return;
    setPhase('importing');
    const imported: ImportedInvoice[] = [];
    let hasFailed = false;
    try {
      const stored: string[] | null = await loadKnownInvoices(userId);
      // Première liaison : seule la facture en tête de liste est importée, car
      // les courses plus anciennes sont souvent déjà consommées.
      const pending: string[] =
        stored === null
          ? keys.slice(0, 1)
          : keys
              .filter((key: string): boolean => !stored.includes(key))
              .slice(0, MAX_IMPORTS_PER_VISIT);
      let known: string[] = stored ?? keys.slice(1);

      for (const [index, key] of pending.entries()) {
        setProgress(`Facture ${index + 1} sur ${pending.length}`);
        setStep('Envoi de la facture');
        const base64: string | null = await downloadInvoice(key);
        if (!isMountedRef.current) return;
        if (base64 === null) {
          throw new ApiError(
            'Carrefour n’a pas fourni la facture. Réessayez dans un instant.',
          );
        }
        const sent: ImportedInvoice = await importInvoicePdf(
          decodeBase64(base64),
          `carrefour:${key}`,
        );
        const analyzed: ImportedInvoice = await waitForInvoice(
          sent,
          (): boolean => isMountedRef.current,
          (stage: string): void => setStep(describeStage(stage)),
        );
        // Écran quitté : au retour, le backend redonnera cette même facture.
        if (!isMountedRef.current) return;
        imported.push(analyzed);
        known = [...known, key];
        await saveKnownInvoices(userId, known);
      }
      setError(null);
    } catch (importError) {
      hasFailed = true;
      setError(getErrorMessage(importError));
    }
    setImportedIds(imported.map(({ id }: ImportedInvoice): string => id));
    setSummary(
      hasFailed && imported.length === 0 ? '' : describeImports(imported),
    );
    setPhase('done');
  };

  const handleNavigation = ({ url, loading }: WebViewNavigation): void => {
    if (loading || phase === 'importing' || phase === 'done') return;
    const page: CarrefourPage = identifyPage(url);
    if (page === 'login') {
      isListingRef.current = false;
      setPhase('login');
    } else if (page === 'purchases') {
      // Relancé à chaque chargement, car une redirection interrompt le script.
      // Dans une même page, le script ignore les appels en double.
      isListingRef.current = true;
      setPhase('listing');
      webViewRef.current?.injectJavaScript(LIST_INVOICES_SCRIPT);
    }
  };

  const handleMessage = ({ nativeEvent }: WebViewMessageEvent): void => {
    const message: CarrefourMessage | null = parseCarrefourMessage(
      nativeEvent.data,
      nativeEvent.url,
    );
    if (message === null) return;

    if (message.type === 'invoice-pdf') {
      if (downloadRef.current?.key === message.key) {
        downloadRef.current.resolve(message.base64);
      }
      return;
    }
    if (!isListingRef.current) return;
    isListingRef.current = false;
    if (message.keys.length === 0) setPhase('attention');
    else void importInvoices(message.keys);
  };

  // Plusieurs factures : l'accueil les liste, une par une.
  const reviewProducts = (): void => {
    const [invoiceId] = importedIds;
    if (importedIds.length === 1 && invoiceId !== undefined) {
      router.replace({ pathname: '/invoice/[id]', params: { id: invoiceId } });
    } else {
      router.back();
    }
  };

  const openCarrefour = (): void => {
    setImportedIds([]);
    isListingRef.current = false;
    setError(null);
    setSummary('');
    setProgress('');
    // Une nouvelle clé recharge la vue web, sans perdre la session Carrefour.
    setVisit((current: number): number => current + 1);
    setPhase('opening');
  };

  const isWorking: boolean =
    phase === 'loading' ||
    phase === 'opening' ||
    phase === 'listing' ||
    phase === 'importing';
  const hasImported: boolean = phase === 'done' && importedIds.length > 0;
  const showWebsite: boolean = phase === 'login' || phase === 'attention';
  const hasWebView: boolean = phase !== 'loading' && phase !== 'intro';

  return (
    <View
      className="flex-1 bg-canvas"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <View className="px-4 pt-2">
        <BackLink label="Retour" />
      </View>

      <View className="flex-1">
        {hasWebView && (
          <View className={showWebsite ? 'flex-1' : 'flex-1 opacity-0'}>
            {showWebsite && (
              <View className="gap-0.5 px-4 pb-4">
                <Text
                  accessibilityRole="header"
                  className="type-h2 text-neutral-900"
                >
                  {TITLES[phase]}
                </Text>
                <Text className="font-sans text-base text-neutral-600">
                  {phase === 'login'
                    ? 'Vous êtes sur le site de Carrefour. InEat ne voit pas votre mot de passe.'
                    : 'Aucune facture n’a été trouvée. Terminez ce que la page demande, puis réessayez.'}
                </Text>
                {phase === 'attention' && (
                  <Button
                    label="Réessayer"
                    icon={RefreshCw}
                    onPress={openCarrefour}
                    className="mt-2"
                  />
                )}
              </View>
            )}
            <WebView<object>
              key={visit}
              ref={webViewRef}
              source={{ uri: CARREFOUR_PURCHASES_URL }}
              originWhitelist={['https://*']}
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
              onNavigationStateChange={handleNavigation}
              onMessage={handleMessage}
              onError={(): void => setPhase('attention')}
            />
          </View>
        )}

        {!showWebsite && (
          <View className="absolute inset-0 justify-center bg-canvas px-4">
            <View className="card items-center gap-3 px-6 py-10">
              <View
                className={`size-14 items-center justify-center rounded-lg ${
                  hasImported ? 'bg-success-50' : 'bg-accent-50'
                }`}
              >
                {isWorking ? (
                  <ActivityIndicator size="large" color={COLORS.accent600} />
                ) : hasImported ? (
                  <CircleCheck size={28} color={COLORS.success700} />
                ) : (
                  <FileText size={28} color={COLORS.accent800} />
                )}
              </View>
              <View
                className="items-center gap-2"
                accessibilityLiveRegion="polite"
              >
                <Text
                  accessibilityRole="header"
                  className="type-h2 text-center text-neutral-900"
                >
                  {TITLES[phase]}
                </Text>
                {phase === 'intro' && (
                  <Text className="text-center font-sans text-base text-neutral-700">
                    Connectez-vous une fois sur le site de Carrefour. InEat y
                    récupère ensuite vos factures, en commençant par la plus
                    récente.
                  </Text>
                )}
                {phase === 'importing' && (
                  <Text className="text-center font-sans-medium text-base text-neutral-900">
                    {`${progress}\n${step}`.trim()}
                  </Text>
                )}
                {phase === 'importing' && (
                  <Text className="text-center font-sans text-sm text-neutral-600">
                    Cela peut prendre quelques minutes. L’analyse continue même
                    si vous quittez cet écran.
                  </Text>
                )}
                {phase === 'done' && summary !== '' && (
                  <Text className="text-center font-sans text-base text-neutral-700">
                    {summary}
                  </Text>
                )}
              </View>
              {phase === 'intro' && (
                <View className="flex-row gap-2 self-stretch rounded-md bg-accent-50 p-3">
                  <View className="pt-0.5">
                    <ShieldCheck size={16} color={COLORS.accent800} />
                  </View>
                  <Text className="flex-1 font-sans text-sm text-accent-800">
                    Votre mot de passe n’est jamais transmis à InEat.
                  </Text>
                </View>
              )}
              {phase === 'done' && error !== null && (
                <ErrorNotice message={error} className="self-stretch" />
              )}
              {(phase === 'intro' || phase === 'done') && (
                <View className="mt-2 gap-3 self-stretch">
                  {hasImported && (
                    <Button
                      label="Vérifier les produits"
                      icon={ListChecks}
                      onPress={reviewProducts}
                    />
                  )}
                  <Button
                    label={
                      phase === 'intro'
                        ? 'Continuer vers Carrefour'
                        : error !== null
                          ? 'Réessayer'
                          : 'Chercher d’autres factures'
                    }
                    variant={hasImported ? 'secondary' : 'primary'}
                    onPress={openCarrefour}
                  />
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
