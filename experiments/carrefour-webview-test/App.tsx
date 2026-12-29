import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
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
import type {
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
  WebViewOpenWindowEvent,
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

// Exécuté uniquement quand on appuie sur « Analyser », et jamais sur la page de
// connexion. Le script lit la structure de la page sans la modifier. Il masque
// les nombres, les identifiants, les e-mails et les valeurs des paramètres.
export const INSPECT_SCRIPT: string = String.raw`(function () {
  if (window.location.hostname !== '${SHOP_HOST}') {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'inspection', lines: ['Analyse désactivée sur cette page.']
    }));
    return;
  }
  function mask(value) {
    return String(value)
      .replace(/[^\s@/]+@[^\s@/]+/g, ':email')
      .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id')
      .replace(/[A-Za-z0-9_-]{24,}/g, function (part) {
        return /\d/.test(part) ? ':id' : part;
      })
      .replace(/\d+/g, '#');
  }
  function maskUrl(value) {
    try {
      var url = new URL(value, window.location.href);
      if (url.protocol === 'blob:' || url.protocol === 'data:') return url.protocol;
      var keys = Array.from(url.searchParams.keys()).map(mask);
      return url.host + mask(url.pathname) + (keys.length ? '?' + keys.join('&') : '');
    } catch (error) { return 'URL illisible'; }
  }
  function unique(values) { return Array.from(new Set(values)); }

  var keywords = /facture|ticket|justificatif|t[ée]l[ée]charger|commande|d[ée]tail|pdf/i;
  var elements = Array.from(document.querySelectorAll('a, button, [role="button"]'))
    .map(function (element) {
      var label = (element.getAttribute('aria-label') || element.textContent || '')
        .replace(/\s+/g, ' ').trim();
      var href = element.getAttribute('href') || '';
      if (!keywords.test(label) && !keywords.test(href)) return '';
      return element.tagName.toLowerCase() + ' « ' + mask(label).slice(0, 60) + ' »' +
        (href ? ' -> ' + maskUrl(href) : '') +
        (element.hasAttribute('download') ? ' [download]' : '');
    }).filter(Boolean);
  var requests = performance.getEntriesByType('resource')
    .filter(function (entry) {
      return /fetch|xmlhttprequest|iframe/.test(entry.initiatorType) &&
        /(^|\.)carrefour\.(fr|com|eu)$/.test(new URL(entry.name).hostname);
    }).map(function (entry) { return entry.initiatorType + ' ' + maskUrl(entry.name); });

  window.ReactNativeWebView.postMessage(JSON.stringify({
    type: 'inspection',
    lines: ['PAGE ' + maskUrl(window.location.href), '', 'LIENS ET BOUTONS']
      .concat(unique(elements).slice(0, 60), ['', 'REQUÊTES CARREFOUR'],
        unique(requests).slice(-60))
  }));
})(); true;`;

// Télécharge la première facture listée dans « Mes achats » avec la session en
// cours. Le PDF n'est ni affiché, ni enregistré, ni envoyé : seuls son type, sa
// taille et sa signature sont rapportés.
export const FETCH_INVOICE_SCRIPT: string = String.raw`(async function () {
  function report(lines) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'inspection', lines: ['FACTURE'].concat(lines)
    }));
  }
  if (window.location.hostname !== '${SHOP_HOST}') {
    report(['Désactivé sur cette page.']);
    return;
  }
  try {
    var links = Array.from(document.querySelectorAll('a[href*="/mes-achats/facture/"]'));
    if (links.length === 0) {
      report(['Aucun lien de facture : ouvrez la liste « Mes achats ».']);
      return;
    }
    var url = new URL(links[0].getAttribute('href'), window.location.href);
    if (url.origin !== window.location.origin) {
      report(['Lien externe, non suivi.']);
      return;
    }
    var response = await fetch(url.href, { credentials: 'same-origin' });
    var buffer = await response.arrayBuffer();
    var signature = String.fromCharCode.apply(null, new Uint8Array(buffer.slice(0, 5)));
    var type = (response.headers.get('content-type') || 'inconnu').split(';')[0];
    var finalUrl = new URL(response.url);
    var isPdf = signature === '%PDF-';
    var lines = [
      'Liens de facture trouvés : ' + links.length,
      'Statut HTTP : ' + response.status + (response.redirected ? ' (redirigé)' : ''),
      'Site final : ' + finalUrl.host,
      'Type : ' + type,
      'Taille : ' + Math.round(buffer.byteLength / 1024) + ' Ko',
      'invoiceType : ' + (url.searchParams.get('invoiceType') || 'absent').replace(/\d+/g, '#'),
      isPdf ? 'RÉSULTAT : vrai PDF récupéré' : 'RÉSULTAT : ce n’est pas un PDF'
    ];
    if (isPdf && buffer.byteLength > 5 * 1024 * 1024) {
      lines.push('Attention : dépasse la limite InEat de 5 Mo');
    }
    report(lines);
  } catch (error) {
    report(['Échec : ' + (error instanceof Error ? error.name : 'erreur inconnue')]);
  }
})(); true;`;

// Lit le détail de la commande ouverte et cherche de vrais codes-barres (GTIN),
// reconnus à leur clé de contrôle. Seuls les noms de champs et des nombres sont
// rapportés, jamais les valeurs.
export const FIND_BARCODES_SCRIPT: string = String.raw`(async function () {
  function report(lines) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'inspection', lines: ['CODES-BARRES'].concat(lines)
    }));
  }
  function isGtin(value) {
    if (!/^(\d{8}|\d{12,14})$/.test(value)) return false;
    var digits = value.split('').map(Number);
    var check = digits.pop();
    var sum = digits.reverse().reduce(function (total, digit, index) {
      return total + digit * (index % 2 === 0 ? 3 : 1);
    }, 0);
    return (10 - (sum % 10)) % 10 === check;
  }
  if (window.location.hostname !== '${SHOP_HOST}') {
    report(['Désactivé sur cette page.']);
    return;
  }
  var match = window.location.pathname.match(/\/mes-achats\/en-ligne\/([A-Za-z0-9_-]*\d[A-Za-z0-9_-]*)\/?$/);
  if (!match) {
    report(['Ouvrez d’abord le détail d’une commande.']);
    return;
  }
  try {
    var response = await fetch('/api/user/orders/' + match[1], {
      credentials: 'same-origin', headers: { accept: 'application/json' }
    });
    if (!response.ok) { report(['Statut HTTP : ' + response.status]); return; }
    var fields = new Map();
    var visit = function (value, path) {
      if (Array.isArray(value)) {
        value.forEach(function (item) { visit(item, path + '[]'); });
      } else if (value !== null && typeof value === 'object') {
        Object.keys(value).forEach(function (key) {
          var name = isGtin(key) ? '{code-barres}' : key.replace(/\d+/g, '#');
          visit(value[key], path ? path + '.' + name : name);
        });
      } else if (/(ean|gtin|barcode|quantity|qty)/i.test(path.split('.').pop()) || isGtin(String(value))) {
        var field = fields.get(path) || { total: 0, codes: new Set() };
        field.total += 1;
        if (isGtin(String(value))) field.codes.add(String(value));
        fields.set(path, field);
      }
    };
    visit(await response.json(), '');
    var lines = Array.from(fields).slice(0, 40).map(function (entry) {
      return entry[0] + ' : ' + entry[1].total + ' valeur(s), dont ' +
        entry[1].codes.size + ' code(s)-barres différent(s)';
    });
    report(lines.length ? lines : ['Aucun code-barres trouvé dans la commande.']);
  } catch (error) {
    report(['Échec : ' + (error instanceof Error ? error.name : 'erreur inconnue')]);
  }
})(); true;`;

interface InspectionMessage {
  type: 'inspection';
  lines: string[];
}

const isInspectionMessage = (value: unknown): value is InspectionMessage => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate: Partial<Record<keyof InspectionMessage, unknown>> = value;

  return (
    candidate.type === 'inspection' &&
    Array.isArray(candidate.lines) &&
    candidate.lines.every(
      (line: unknown): line is string => typeof line === 'string',
    )
  );
};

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

  const [report, setReport] = useState<string | null>(null);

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

  // Un lien prévu pour un nouvel onglet est signalé au lieu d'être ouvert.
  const handleOpenWindow = ({ nativeEvent }: WebViewOpenWindowEvent): void => {
    const location: PageLocation = parseLocation(nativeEvent.targetUrl);
    const path: string = location.path.replace(/[^/]*\d[^/]*/g, ':id');
    setReport(
      location.host === ''
        ? 'NOUVEL ONGLET : adresse interne (blob ou vide)'
        : `NOUVEL ONGLET : ${location.host}${path}`,
    );
  };

  const handleMessage = ({ nativeEvent }: WebViewMessageEvent): void => {
    try {
      const message: unknown = JSON.parse(nativeEvent.data);
      if (isInspectionMessage(message)) setReport(message.lines.join('\n'));
    } catch {
      // Message émis par le site lui-même : sans intérêt pour le test.
    }
  };

  const inspectPage = (): void => {
    webViewRef.current?.injectJavaScript(INSPECT_SCRIPT);
  };

  const fetchInvoice = (): void => {
    setReport('Récupération de la facture…');
    webViewRef.current?.injectJavaScript(FETCH_INVOICE_SCRIPT);
  };

  const findBarcodes = (): void => {
    setReport('Recherche des codes-barres…');
    webViewRef.current?.injectJavaScript(FIND_BARCODES_SCRIPT);
  };

  const shareReport = async (): Promise<void> => {
    if (report !== null) await Share.share({ message: report });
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
          onMessage={handleMessage}
          onOpenWindow={handleOpenWindow}
          style={styles.webView}
        />
        {report !== null && (
          <View style={styles.report}>
            <ScrollView>
              <Text selectable style={styles.reportText}>
                {report}
              </Text>
            </ScrollView>
            <View style={styles.reportActions}>
              <Pressable
                accessibilityRole="button"
                onPress={shareReport}
                style={styles.button}
              >
                <Text style={styles.buttonText}>Partager</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={(): void => setReport(null)}
                style={styles.button}
              >
                <Text style={styles.buttonText}>Fermer</Text>
              </Pressable>
            </View>
          </View>
        )}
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
          <Pressable
            accessibilityRole="button"
            onPress={inspectPage}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Analyser</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={fetchInvoice}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Facture</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={findBarcodes}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Codes</Text>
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
  report: { height: 280, padding: 12, gap: 8, backgroundColor: '#f3f4f6' },
  reportText: { fontSize: 11, color: '#111827' },
  reportActions: { flexDirection: 'row', gap: 12 },
  footer: { flexDirection: 'row', gap: 6, padding: 8 },
  button: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#f4bb5f',
  },
  buttonText: { fontSize: 12, fontWeight: '600', color: '#111827' },
});
