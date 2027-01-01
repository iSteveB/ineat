import { usePathname } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactElement, ReactNode } from 'react';
import { AppState, View } from 'react-native';
import type { AppStateStatus } from 'react-native';

import { CarrefourWebView } from '@/components/carrefour-web-view';
import { useProfile } from '@/components/profile-provider';
import { ApiNetworkError } from '@/lib/api';
import { forgetKnownInvoices, loadKnownInvoices } from '@/lib/carrefour';
import {
  findNewInvoices,
  importCarrefourInvoice,
  MAX_IMPORTS,
} from '@/lib/carrefour-import';
import {
  forgetWatchState,
  isCheckDue,
  loadWatchState,
  updateWatchState,
} from '@/lib/carrefour-watch';
import type { WatchState } from '@/lib/carrefour-watch';
import { useCarrefourPage } from '@/lib/use-carrefour-page';
import { clearWebSessions } from '@/lib/web-session';

/** Laisse l'accueil s'afficher avant d'ouvrir Carrefour. */
const START_DELAY_MS = 3_000;
const PAGE_TIMEOUT_MS = 60_000;
/** La page de connexion peut n'être qu'une étape avant « Mes achats ». */
const LOGIN_GRACE_MS = 15_000;
const CARREFOUR_PATH = '/carrefour';

export type CarrefourNotice = 'importing' | 'login' | 'failed';

interface CarrefourContextValue {
  notice: CarrefourNotice | null;
  hideNotice: () => void;
  /** Augmente à chaque facture importée en arrière-plan. */
  importCount: number;
  /** Oublie le compte Carrefour lié sur ce téléphone. */
  unlink: () => Promise<void>;
}

const CarrefourContext = createContext<CarrefourContextValue>({
  notice: null,
  hideNotice: (): void => undefined,
  importCount: 0,
  unlink: async (): Promise<void> => undefined,
});

export const useCarrefour = (): CarrefourContextValue =>
  useContext(CarrefourContext);

/**
 * Cherche les nouvelles factures Carrefour à l'ouverture de l'app, dans une page
 * invisible. Sans session ouverte ou si la page résiste, elle n'insiste pas.
 */
export function CarrefourProvider({
  userId,
  children,
}: {
  userId: string | undefined;
  children: ReactNode;
}): ReactElement {
  const pathname: string = usePathname();
  const { profile, refresh: refreshProfile } = useProfile();
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [notice, setNotice] = useState<CarrefourNotice | null>(null);
  const [importCount, setImportCount] = useState<number>(0);
  // Numéro de la recherche en cours ; 0 quand il n'y en a pas.
  const runRef = useRef<number>(0);
  const lastRunRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const importsRemaining: number =
    profile?.capabilities.driveImportsRemaining ?? 0;
  const isCarrefourOpen: boolean = pathname === CARREFOUR_PATH;
  const canCheck: boolean =
    userId !== undefined && importsRemaining > 0 && !isCarrefourOpen;

  const setTimer = (action: () => void, delay: number): void => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(action, delay);
  };

  const finish = (result: CarrefourNotice | null): void => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    runRef.current = 0;
    setIsRunning(false);
    setIsImporting(false);
    setNotice(result);
  };

  const save = async (changes: Partial<WatchState>): Promise<void> => {
    if (userId === undefined) return;
    await updateWatchState(userId, changes).catch((): void => undefined);
  };

  const importInvoices = async (keys: string[]): Promise<void> => {
    if (userId === undefined) return;
    const run: number = runRef.current;
    const isCurrent = (): boolean => run !== 0 && runRef.current === run;
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    setIsImporting(true);
    await save({ lastCheckAt: Date.now() });

    let { attempted } = await loadWatchState(userId);
    const pending: string[] = (await findNewInvoices(userId, keys))
      .filter((key: string): boolean => !attempted.includes(key))
      .slice(0, Math.min(MAX_IMPORTS, importsRemaining));
    if (!isCurrent()) return;
    if (pending.length === 0) {
      finish(null);
      return;
    }

    setNotice('importing');
    let result: CarrefourNotice | null = null;
    for (const key of pending) {
      const markAttempted = async (): Promise<void> => {
        attempted = [...attempted, key];
        await save({ attempted });
      };
      try {
        const invoice = await importCarrefourInvoice({
          userId,
          key,
          download: page.downloadInvoice,
          shouldContinue: isCurrent,
          onSent: markAttempted,
        });
        if (invoice === null) return;
        setImportCount((count: number): number => count + 1);
      } catch (error) {
        if (!isCurrent()) return;
        // Une coupure passe seule : la facture reviendra à la prochaine fois.
        if (!(error instanceof ApiNetworkError)) {
          if (!attempted.includes(key)) await markAttempted();
          result = 'failed';
        }
        break;
      }
    }
    void refreshProfile();
    if (isCurrent()) finish(result);
  };

  const page = useCarrefourPage({
    isWatching: isRunning && !isImporting,
    onLogin: (): void =>
      setTimer((): void => {
        void save({
          needsLogin: true,
          isLoginNoticeHidden: false,
          lastCheckAt: Date.now(),
        });
        finish('login');
      }, LOGIN_GRACE_MS),
    onPurchases: (): void => setTimer(giveUp, PAGE_TIMEOUT_MS),
    onInvoices: (keys: string[]): void => {
      if (keys.length === 0) giveUp();
      else void importInvoices(keys);
    },
  });

  const giveUp = (): void => {
    void save({ lastCheckAt: Date.now() });
    finish(null);
  };

  const check = async (): Promise<void> => {
    if (!canCheck || userId === undefined || runRef.current !== 0) return;
    lastRunRef.current += 1;
    const run: number = lastRunRef.current;
    runRef.current = run;
    const [known, state] = await Promise.all([
      loadKnownInvoices(userId),
      loadWatchState(userId),
    ]).catch((): [null, null] => [null, null]);
    if (runRef.current !== run) return;
    if (known === null || state === null || !isCheckDue(state)) {
      runRef.current = 0;
      return;
    }
    setNotice(null);
    setIsRunning(true);
    setTimer(giveUp, PAGE_TIMEOUT_MS);
  };
  const checkRef = useRef<() => Promise<void>>(check);
  useEffect((): void => {
    checkRef.current = check;
  });

  useEffect((): (() => void) | undefined => {
    if (!canCheck) return undefined;
    const timer = setTimeout(
      (): void => void checkRef.current(),
      START_DELAY_MS,
    );
    const subscription = AppState.addEventListener(
      'change',
      (state: AppStateStatus): void => {
        if (state === 'active') void checkRef.current();
      },
    );
    return (): void => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [canCheck]);

  const { cancelDownload } = page;
  const stop = useCallback((): void => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    runRef.current = 0;
    cancelDownload();
  }, [cancelDownload]);

  // L'écran Carrefour fait lui-même la recherche : une seule à la fois.
  useEffect((): (() => void) | undefined => {
    if (userId === undefined) return undefined;
    if (isCarrefourOpen) {
      stop();
      setIsRunning(false);
      setIsImporting(false);
      setNotice(null);
      return undefined;
    }
    let isCancelled = false;
    void loadWatchState(userId).then(
      ({ needsLogin, isLoginNoticeHidden }: WatchState): void => {
        if (!isCancelled && needsLogin && !isLoginNoticeHidden) {
          setNotice('login');
        }
      },
      (): void => undefined,
    );
    return (): void => {
      isCancelled = true;
    };
  }, [isCarrefourOpen, stop, userId]);

  useEffect((): (() => void) => stop, [stop]);

  const hideNotice = useCallback((): void => {
    setNotice(null);
    if (userId !== undefined) {
      void updateWatchState(userId, { isLoginNoticeHidden: true }).catch(
        (): void => undefined,
      );
    }
  }, [userId]);

  const unlink = useCallback(async (): Promise<void> => {
    // Une recherche en cours enregistrerait à nouveau le compte.
    stop();
    setIsRunning(false);
    setIsImporting(false);
    setNotice(null);
    await clearWebSessions();
    if (userId === undefined) return;
    await Promise.all([forgetKnownInvoices(userId), forgetWatchState(userId)]);
  }, [stop, userId]);

  const value = useMemo<CarrefourContextValue>(
    () => ({ notice, hideNotice, importCount, unlink }),
    [notice, hideNotice, importCount, unlink],
  );

  return (
    <CarrefourContext.Provider value={value}>
      {/* Derrière l'app, en taille réelle : Carrefour s'affiche normalement. */}
      {isRunning && (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          className="absolute inset-0 opacity-0"
        >
          <CarrefourWebView page={page} onError={(): void => finish(null)} />
        </View>
      )}
      {children}
    </CarrefourContext.Provider>
  );
}
