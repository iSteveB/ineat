import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

const CHECK_INTERVAL_MS = 12 * 60 * 60_000;

/** Recherche automatique des factures, réglée et suivie sur ce téléphone. */
const WatchStateSchema = z.object({
  isEnabled: z.boolean().catch(true),
  lastCheckAt: z.number().catch(0),
  /** Carrefour a redemandé une connexion : la recherche attend. */
  needsLogin: z.boolean().catch(false),
  isLoginNoticeHidden: z.boolean().catch(false),
  /** Factures déjà envoyées une fois : un échec n'est pas relancé seul. */
  attempted: z.array(z.string()).catch([]),
});
export type WatchState = z.infer<typeof WatchStateSchema>;

const storageKey = (userId: string): string => `carrefour-watch:${userId}`;

export const loadWatchState = async (userId: string): Promise<WatchState> => {
  const stored: string | null = await AsyncStorage.getItem(storageKey(userId));
  try {
    return WatchStateSchema.parse(JSON.parse(stored ?? '{}'));
  } catch {
    return WatchStateSchema.parse({});
  }
};

export const updateWatchState = async (
  userId: string,
  changes: Partial<WatchState>,
): Promise<void> => {
  const current: WatchState = await loadWatchState(userId);
  await AsyncStorage.setItem(
    storageKey(userId),
    JSON.stringify({ ...current, ...changes }),
  );
};

export const forgetWatchState = (userId: string): Promise<void> =>
  AsyncStorage.removeItem(storageKey(userId));

export const isCheckDue = ({
  isEnabled,
  needsLogin,
  lastCheckAt,
}: WatchState): boolean =>
  isEnabled &&
  !needsLogin &&
  // `abs` : une horloge remise à l'heure ne doit pas bloquer la recherche.
  Math.abs(Date.now() - lastCheckAt) >= CHECK_INTERVAL_MS;
