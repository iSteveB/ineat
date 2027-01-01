import { useCallback, useRef } from 'react';
import type { RefObject } from 'react';
import type { WebView } from 'react-native-webview';
import type {
  WebViewMessageEvent,
  WebViewNavigation,
} from 'react-native-webview';

import {
  buildDownloadScript,
  identifyPage,
  LIST_INVOICES_SCRIPT,
  parseCarrefourMessage,
} from '@/lib/carrefour';
import type { CarrefourMessage, CarrefourPage } from '@/lib/carrefour';

const DOWNLOAD_TIMEOUT_MS = 60_000;

interface PendingDownload {
  key: string;
  resolve: (base64: string | null) => void;
}

interface CarrefourPageOptions {
  /** À faux, les changements de page sont ignorés. */
  isWatching: boolean;
  onLogin: () => void;
  onPurchases: () => void;
  /** Identifiants des factures, de la plus récente à la plus ancienne. */
  onInvoices: (keys: string[]) => void;
}

export interface CarrefourPageControls {
  webViewRef: RefObject<WebView<object> | null>;
  handleNavigation: (navigation: WebViewNavigation) => void;
  handleMessage: (event: WebViewMessageEvent) => void;
  /** Ignore la liste si elle arrive trop tard. */
  stopListing: () => void;
  /** Le PDF en base64, ou `null` si Carrefour ne l'a pas fourni. */
  downloadInvoice: (key: string) => Promise<string | null>;
  cancelDownload: () => void;
}

/** Dialogue avec la page « Mes achats » de Carrefour, ouverte dans l'app. */
export const useCarrefourPage = ({
  isWatching,
  onLogin,
  onPurchases,
  onInvoices,
}: CarrefourPageOptions): CarrefourPageControls => {
  const webViewRef = useRef<WebView<object>>(null);
  const isListingRef = useRef<boolean>(false);
  const downloadRef = useRef<PendingDownload | null>(null);

  const stopListing = useCallback((): void => {
    isListingRef.current = false;
  }, []);

  const cancelDownload = useCallback(
    (): void => downloadRef.current?.resolve(null),
    [],
  );

  const downloadInvoice = useCallback(
    (key: string): Promise<string | null> =>
      new Promise<string | null>(
        (resolve: (base64: string | null) => void): void => {
          const finish = (base64: string | null): void => {
            clearTimeout(timer);
            downloadRef.current = null;
            resolve(base64);
          };
          const timer = setTimeout(
            (): void => finish(null),
            DOWNLOAD_TIMEOUT_MS,
          );
          downloadRef.current = { key, resolve: finish };
          webViewRef.current?.injectJavaScript(buildDownloadScript(key));
        },
      ),
    [],
  );

  const handleNavigation = ({ url, loading }: WebViewNavigation): void => {
    if (loading || !isWatching) return;
    const page: CarrefourPage = identifyPage(url);
    if (page === 'login') {
      isListingRef.current = false;
      onLogin();
    } else if (page === 'purchases') {
      // Relancé à chaque chargement, car une redirection interrompt le script.
      // Dans une même page, le script ignore les appels en double.
      isListingRef.current = true;
      onPurchases();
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
    onInvoices(message.keys);
  };

  return {
    webViewRef,
    handleNavigation,
    handleMessage,
    stopListing,
    downloadInvoice,
    cancelDownload,
  };
};
