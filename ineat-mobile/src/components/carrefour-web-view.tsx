import type { ReactElement } from 'react';
import { WebView } from 'react-native-webview';

import { CARREFOUR_PURCHASES_URL } from '@/lib/carrefour';
import type { CarrefourPageControls } from '@/lib/use-carrefour-page';

/** La page « Mes achats » de Carrefour, avec la session du téléphone. */
export function CarrefourWebView({
  page,
  onError,
}: {
  page: CarrefourPageControls;
  onError: () => void;
}): ReactElement {
  return (
    <WebView<object>
      ref={page.webViewRef}
      source={{ uri: CARREFOUR_PURCHASES_URL }}
      originWhitelist={['https://*']}
      sharedCookiesEnabled
      thirdPartyCookiesEnabled
      onNavigationStateChange={page.handleNavigation}
      onMessage={page.handleMessage}
      onError={onError}
    />
  );
}
