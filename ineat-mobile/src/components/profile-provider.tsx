import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactElement, ReactNode } from 'react';
import { AppState } from 'react-native';
import type { AppStateStatus } from 'react-native';

import { getUnreadCount } from '@/lib/notifications';
import { getProfile } from '@/lib/profile';
import type { Profile } from '@/lib/profile';

interface ProfileContextValue {
  /** `null` tant que le profil n'a pas pu être lu. */
  profile: Profile | null;
  setProfile: (profile: Profile) => void;
  unreadCount: number;
  setUnreadCount: (count: number) => void;
  /** Relit le profil et le nombre de notifications non lues. */
  refresh: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue>({
  profile: null,
  setProfile: (): void => undefined,
  unreadCount: 0,
  setUnreadCount: (): void => undefined,
  refresh: async (): Promise<void> => undefined,
});

export const useProfile = (): ProfileContextValue => useContext(ProfileContext);

/** Ce que l'en-tête affiche sur tous les écrans. À recréer à chaque compte. */
export function ProfileProvider({
  isSignedIn,
  children,
}: {
  isSignedIn: boolean;
  children: ReactNode;
}): ReactElement {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const refresh = useCallback(async (): Promise<void> => {
    if (!isSignedIn) return;
    // Un échec garde les valeurs précédentes : l'en-tête reste utilisable.
    await Promise.all([
      getProfile().then(setProfile, (): void => undefined),
      getUnreadCount().then(setUnreadCount, (): void => undefined),
    ]);
  }, [isSignedIn]);

  useEffect((): (() => void) => {
    void refresh();
    const subscription = AppState.addEventListener(
      'change',
      (state: AppStateStatus): void => {
        if (state === 'active') void refresh();
      },
    );
    return (): void => subscription.remove();
  }, [refresh]);

  const value = useMemo<ProfileContextValue>(
    () => ({ profile, setProfile, unreadCount, setUnreadCount, refresh }),
    [profile, unreadCount, refresh],
  );

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}
