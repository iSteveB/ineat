import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type {
  WebViewMessageEvent,
  WebViewNavigation,
} from 'react-native-webview';

const PURCHASES_URL = 'https://www.carrefour.fr/mon-compte/mes-achats';
const LOGIN_HOST = 'moncompte.carrefour.fr';
const SHOP_HOST = 'www.carrefour.fr';
const PURCHASES_PATTERN = /^\/mon-compte\/mes-achats(\/en-ligne)?\/?$/;
const STORAGE_KEY = 'carrefour-imported-invoices';
const SYNC_TIMEOUT_MS = 60_000;

type Phase = 'opening' | 'login' | 'syncing' | 'done' | 'attention';

interface FetchedInvoice {
  key: string;
  sizeKb: number;
}

interface SyncMessage {
  type: 'invoice-sync';
  found: number;
  remaining: number;
  failed: number;
  fetched: FetchedInvoice[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isFetchedInvoice = (value: unknown): value is FetchedInvoice =>
  isRecord(value) &&
  typeof value.key === 'string' &&
  typeof value.sizeKb === 'number';

const isSyncMessage = (value: unknown): value is SyncMessage =>
  isRecord(value) &&
  value.type === 'invoice-sync' &&
  typeof value.found === 'number' &&
  typeof value.remaining === 'number' &&
  typeof value.failed === 'number' &&
  Array.isArray(value.fetched) &&
  value.fetched.every(isFetchedInvoice);

const parseJson = (value: string): unknown => {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
};

// Attend la liste des commandes, puis télécharge une par une les factures
// inconnues (5 au plus par ouverture) avec la session de l'utilisateur. Les PDF
// restent en mémoire : seuls l'identifiant de la facture et sa taille sortent.
const buildSyncScript = (knownKeys: string[]): string => String.raw`(async function () {
  if (window.location.hostname !== '${SHOP_HOST}' || window.ineatSyncStarted) return;
  window.ineatSyncStarted = true;
  var known = new Set(${JSON.stringify(knownKeys)});
  var wait = function (ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  };
  var readInvoices = function () {
    var invoices = new Map();
    document.querySelectorAll('a[href*="/mes-achats/facture/"]').forEach(function (link) {
      var url = new URL(link.getAttribute('href'), window.location.href);
      if (url.origin === window.location.origin) {
        invoices.set(url.pathname.split('/').pop() + ':' + (url.searchParams.get('invoiceType') || ''), url.href);
      }
    });
    return invoices;
  };

  var invoices = readInvoices();
  for (var attempt = 0; attempt < 30 && invoices.size === 0; attempt += 1) {
    await wait(500);
    invoices = readInvoices();
  }
  if (invoices.size > 0) {
    await wait(500);
    invoices = readInvoices();
  }

  var pending = Array.from(invoices).filter(function (entry) { return !known.has(entry[0]); });
  var fetched = [];
  var failed = 0;
  for (var entry of pending.slice(0, 5)) {
    try {
      var response = await fetch(entry[1], { credentials: 'same-origin' });
      var buffer = await response.arrayBuffer();
      var signature = String.fromCharCode.apply(null, new Uint8Array(buffer.slice(0, 5)));
      if (response.ok && signature === '%PDF-') {
        fetched.push({ key: entry[0], sizeKb: Math.round(buffer.byteLength / 1024) });
      } else {
        failed += 1;
      }
    } catch (error) {
      failed += 1;
    }
  }
  window.ReactNativeWebView.postMessage(JSON.stringify({
    type: 'invoice-sync', found: invoices.size, failed: failed,
    remaining: Math.max(0, pending.length - 5), fetched: fetched
  }));
})(); true;`;

const describeResult = (message: SyncMessage): string => {
  if (message.found === 0) return 'Aucune facture trouvée dans la liste.';
  const lines: string[] = [
    `Factures dans la liste : ${message.found}`,
    `Nouvelles factures récupérées : ${message.fetched.length}`,
  ];
  if (message.fetched.length > 0) {
    const sizes: string = message.fetched
      .map(({ sizeKb }: FetchedInvoice): string => `${sizeKb} Ko`)
      .join(', ');
    lines.push(`Tailles : ${sizes}`);
  }
  if (message.failed > 0) lines.push(`Échecs : ${message.failed}`);
  if (message.remaining > 0) {
    lines.push(`Restantes pour la prochaine fois : ${message.remaining}`);
  }
  return lines.join('\n');
};

const PHASE_TITLES: Record<Phase, string> = {
  opening: 'Connexion à Carrefour…',
  login: 'Connectez-vous à Carrefour',
  syncing: 'Recherche de nouvelles factures…',
  done: 'Factures à jour',
  attention: 'Vérifiez la page Carrefour',
};

export default function App(): ReactElement {
  const webViewRef = useRef<WebView<object>>(null);
  const syncingRef = useRef<boolean>(false);
  const [knownKeys, setKnownKeys] = useState<string[] | null>(null);
  const [phase, setPhase] = useState<Phase>('opening');
  const [result, setResult] = useState<string>('');
  const [openedAt, setOpenedAt] = useState<number>(Date.now());
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [loginSeen, setLoginSeen] = useState<boolean>(false);

  useEffect((): void => {
    const loadKnownKeys = async (): Promise<void> => {
      try {
        const stored: unknown = parseJson(
          (await AsyncStorage.getItem(STORAGE_KEY)) ?? '[]',
        );
        setKnownKeys(
          Array.isArray(stored)
            ? stored.filter(
                (key: unknown): key is string => typeof key === 'string',
              )
            : [],
        );
      } catch {
        setKnownKeys([]);
      }
    };
    void loadKnownKeys();
  }, []);

  // Si rien n'aboutit, la page Carrefour est montrée au lieu de tourner sans fin.
  useEffect((): (() => void) | undefined => {
    if (phase !== 'opening' && phase !== 'syncing') return undefined;
    const timer = setTimeout((): void => {
      syncingRef.current = false;
      setPhase('attention');
    }, SYNC_TIMEOUT_MS);
    return (): void => clearTimeout(timer);
  }, [phase]);

  const handleNavigation = ({ url, loading }: WebViewNavigation): void => {
    // Les paramètres d'URL sont ignorés : ils peuvent contenir des jetons.
    const match: RegExpMatchArray | null = url.match(
      /^https:\/\/([^/?#]+)([^?#]*)/,
    );
    const host: string = match?.[1] ?? '';
    const path: string = match?.[2] ?? '';

    if (host === LOGIN_HOST) {
      syncingRef.current = false;
      if (!loading) {
        setLoginSeen(true);
        setPhase('login');
      }
      return;
    }
    if (
      !loading &&
      phase !== 'done' &&
      host === SHOP_HOST &&
      PURCHASES_PATTERN.test(path)
    ) {
      // Relancé à chaque chargement, car une redirection interrompt le script.
      // Dans une même page, le script ignore les appels en double.
      syncingRef.current = true;
      setPhase('syncing');
      webViewRef.current?.injectJavaScript(buildSyncScript(knownKeys ?? []));
    }
  };

  const handleMessage = ({ nativeEvent }: WebViewMessageEvent): void => {
    const message: unknown = parseJson(nativeEvent.data);
    if (!syncingRef.current || !isSyncMessage(message)) return;

    const keys: string[] = [
      ...(knownKeys ?? []),
      ...message.fetched.map(({ key }: FetchedInvoice): string => key),
    ];
    syncingRef.current = false;
    setKnownKeys(keys);
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(keys)).catch(
      (): void => setResult('Factures récupérées, mais non mémorisées.'),
    );
    setResult(describeResult(message));
    setDurationMs(Date.now() - openedAt);
    setPhase(message.found === 0 || message.failed > 0 ? 'attention' : 'done');
  };

  const restart = (): void => {
    syncingRef.current = false;
    setResult('');
    setDurationMs(null);
    setLoginSeen(false);
    setOpenedAt(Date.now());
    setPhase('opening');
    webViewRef.current?.injectJavaScript(
      `window.location.href = ${JSON.stringify(PURCHASES_URL)}; true;`,
    );
  };

  const forgetInvoices = (): void => {
    setKnownKeys([]);
    void AsyncStorage.removeItem(STORAGE_KEY).catch((): void => undefined);
    setResult('Factures oubliées : elles seront récupérées à nouveau.');
  };

  const isWorking: boolean = phase === 'opening' || phase === 'syncing';
  const showWebsite: boolean = phase === 'login' || phase === 'attention';

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={showWebsite ? styles.header : styles.panel}>
          {isWorking && <ActivityIndicator size="large" color="#f4bb5f" />}
          <Text style={styles.title}>{PHASE_TITLES[phase]}</Text>
          {result !== '' && <Text style={styles.text}>{result}</Text>}
          {durationMs !== null && (
            <Text style={styles.text}>
              {`Durée : ${Math.round(durationMs / 1000)} s, ${
                loginSeen ? 'avec connexion' : 'sans se reconnecter'
              }`}
            </Text>
          )}
          {(phase === 'done' || phase === 'attention') && (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={restart}
                style={styles.button}
              >
                <Text style={styles.buttonText}>Relancer</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={forgetInvoices}
                style={styles.button}
              >
                <Text style={styles.buttonText}>Oublier les factures</Text>
              </Pressable>
            </View>
          )}
        </View>
        {knownKeys !== null && (
          <View style={showWebsite ? styles.website : styles.websiteHidden}>
            <WebView<object>
              ref={webViewRef}
              source={{ uri: PURCHASES_URL }}
              originWhitelist={['https://*']}
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
              onNavigationStateChange={handleNavigation}
              onMessage={handleMessage}
              onError={(): void => setPhase('attention')}
            />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: { padding: 12, gap: 6 },
  panel: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 16,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    color: '#111827',
  },
  text: { fontSize: 14, textAlign: 'center', color: '#4b5563' },
  website: { flex: 1 },
  websiteHidden: { flex: 1, opacity: 0 },
  actions: { flexDirection: 'row', gap: 8 },
  button: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#f4bb5f',
  },
  buttonText: { fontSize: 14, fontWeight: '600', color: '#111827' },
});
