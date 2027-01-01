import { TurboModuleRegistry } from 'react-native';
import type { TurboModule } from 'react-native';

const CLEAR_TIMEOUT_MS = 3_000;

interface NetworkingModule extends TurboModule {
  clearCookies: (callback: (isCleared: boolean) => void) => void;
}

/**
 * Ferme les sessions ouvertes dans les pages web de l'app. La session InEat
 * n'est pas concernée : elle est gardée à part. Sur iPhone, les pages web ont
 * leur propre réserve de cookies, que cette commande n'atteint pas.
 */
export const clearWebSessions = async (): Promise<void> => {
  const networking: NetworkingModule | null | undefined =
    TurboModuleRegistry.get<NetworkingModule>('Networking');
  if (!networking) return;
  await new Promise<void>((resolve: () => void): void => {
    const timer = setTimeout(resolve, CLEAR_TIMEOUT_MS);
    networking.clearCookies((): void => {
      clearTimeout(timer);
      resolve();
    });
  });
};
