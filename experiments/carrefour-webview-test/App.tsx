import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type { WebViewNavigation } from 'react-native-webview';
import type {
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
} from 'react-native-webview/lib/WebViewTypes';

const PURCHASES_URL = 'https://www.carrefour.fr/mon-compte/mes-achats';
const LOGIN_HOST = 'moncompte.carrefour.fr';
const SHOP_HOST = 'www.carrefour.fr';
const PURCHASES_PATH = '/mon-compte/mes-achats';

type TestStatus = 'loading' | 'login' | 'purchases' | 'other';

interface PageLocation {
  host: string;
  path: string;
}

const STATUS_LABELS: Record<TestStatus, string> = {
  loading: 'Chargement…',
  login: 'Page de connexion : connectez-vous',
  purchases: 'Page « Mes achats » atteinte',
  other: 'Autre page',
};

// Les paramètres d'URL sont ignorés : ils peuvent contenir des jetons de connexion.
const parseLocation = (url: string): PageLocation => {
  const match: RegExpMatchArray | null = url.match(
    /^https?:\/\/([^/?#]+)([^?#]*)/,
  );

  return { host: match?.[1] ?? '', path: match?.[2] ?? '' };
};

const getStatus = ({ host, path }: PageLocation): TestStatus => {
  if (host === LOGIN_HOST) return 'login';
  if (host === SHOP_HOST && path.startsWith(PURCHASES_PATH)) return 'purchases';
  return 'other';
};

export default function App(): ReactElement {
  const webViewRef = useRef<WebView<object>>(null);
  const [status, setStatus] = useState<TestStatus>('loading');
  const [host, setHost] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const handleNavigation = (navigation: WebViewNavigation): void => {
    const location: PageLocation = parseLocation(navigation.url);
    setHost(location.host);
    setStatus(navigation.loading ? 'loading' : getStatus(location));
  };

  const handleHttpError = ({ nativeEvent }: WebViewHttpErrorEvent): void => {
    const location: PageLocation = parseLocation(nativeEvent.url);
    setError(`HTTP ${nativeEvent.statusCode} sur ${location.host}`);
  };

  const handleLoadError = ({ nativeEvent }: WebViewErrorEvent): void => {
    setError(`Erreur ${nativeEvent.code} : ${nativeEvent.description}`);
  };

  const openPurchases = (): void => {
    setError(null);
    // Navigation déclenchée comme un lien ordinaire, sans lire la page.
    webViewRef.current?.injectJavaScript(
      `window.location.href = ${JSON.stringify(PURCHASES_URL)}; true;`,
    );
  };

  const reload = (): void => {
    setError(null);
    webViewRef.current?.reload();
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Text style={styles.status}>{STATUS_LABELS[status]}</Text>
          <Text style={styles.host}>{host}</Text>
          {error !== null && <Text style={styles.error}>{error}</Text>}
        </View>
        <WebView<object>
          ref={webViewRef}
          source={{ uri: PURCHASES_URL }}
          originWhitelist={['https://*']}
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          onNavigationStateChange={handleNavigation}
          onHttpError={handleHttpError}
          onError={handleLoadError}
          style={styles.webView}
        />
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={openPurchases}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Mes achats</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={reload}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Recharger</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: { paddingHorizontal: 16, paddingVertical: 8, gap: 2 },
  status: { fontSize: 16, fontWeight: '600', color: '#111827' },
  host: { fontSize: 12, color: '#4b5563' },
  error: { fontSize: 12, color: '#b91c1c' },
  webView: { flex: 1 },
  footer: { flexDirection: 'row', gap: 12, padding: 12 },
  button: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#f4bb5f',
  },
  buttonText: { fontSize: 14, fontWeight: '600', color: '#111827' },
});
