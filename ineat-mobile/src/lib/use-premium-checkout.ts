import { useCallback, useEffect, useState } from 'react';

import { useProfile } from '@/components/profile-provider';
import { ApiError, getErrorMessage } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { getProfile } from '@/lib/profile';
import type { Profile } from '@/lib/profile';
import {
  activatePremium,
  buyPremium,
  isStoreConfigured,
  loadPremiumOffers,
  ownsPremium,
  restorePremium,
} from '@/lib/purchases';
import type { PremiumOffer, PremiumOffers } from '@/lib/purchases';
import { hasPaidPlan, startTrial } from '@/lib/subscription';

export type CheckoutTask = 'TRIAL' | 'PURCHASE' | 'RESTORE' | 'ACTIVATION';

const OFFERS_ERROR =
  'Les formules n’ont pas pu être chargées. Réessayez dans un instant.';
const ACTIVATION_ERROR =
  'Votre paiement est bien enregistré, mais Premium n’est pas encore activé. Réessayez dans un instant.';
const NOTHING_TO_RESTORE =
  'Aucun abonnement Premium n’a été trouvé sur ce compte App Store ou Google Play.';

interface PremiumCheckout {
  profile: Profile | null;
  /** Les formules du store, `null` tant qu'elles ne sont pas à vendre. */
  offers: PremiumOffers | null;
  isLoading: boolean;
  task: CheckoutTask | null;
  /** Un achat payé attend que le backend active Premium. */
  isAwaitingActivation: boolean;
  error: string | null;
  reload: () => Promise<void>;
  tryForFree: () => Promise<boolean>;
  buy: (offer: PremiumOffer) => Promise<void>;
  restore: () => Promise<void>;
  activate: () => Promise<void>;
}

/** Essai, achat et restauration de Premium depuis l'offre. */
export const usePremiumCheckout = (): PremiumCheckout => {
  const { data: session } = authClient.useSession();
  const userId: string | undefined = session?.user.id;
  const { profile, setProfile } = useProfile();
  const [offers, setOffers] = useState<PremiumOffers | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [task, setTask] = useState<CheckoutTask | null>(null);
  const [isAwaitingActivation, setIsAwaitingActivation] =
    useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (): Promise<void> => {
    if (userId === undefined) return;
    setError(null);
    setIsLoading(true);
    try {
      const current: Profile = await getProfile();
      setProfile(current);
      if (!isStoreConfigured || hasPaidPlan(current)) return;
      try {
        setOffers(await loadPremiumOffers(userId));
        // Un achat interrompu avant son activation se termine ici.
        setIsAwaitingActivation(await ownsPremium(userId));
      } catch {
        throw new ApiError(OFFERS_ERROR);
      }
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [setProfile, userId]);

  useEffect((): void => {
    void reload();
  }, [reload]);

  const run = async (
    name: CheckoutTask,
    action: () => Promise<void>,
  ): Promise<boolean> => {
    setError(null);
    setTask(name);
    try {
      await action();
      return true;
    } catch (actionError) {
      setError(getErrorMessage(actionError));
      return false;
    } finally {
      setTask(null);
    }
  };

  const finishActivation = async (): Promise<void> => {
    setIsAwaitingActivation(true);
    let isActive = false;
    try {
      isActive = await activatePremium();
    } catch {
      // Le message ci-dessous dit l'essentiel : rien n'est perdu.
    }
    if (!isActive) throw new ApiError(ACTIVATION_ERROR);
    setProfile(await getProfile());
    setIsAwaitingActivation(false);
  };

  return {
    profile,
    offers,
    isLoading,
    task,
    isAwaitingActivation,
    error,
    reload,
    tryForFree: (): Promise<boolean> =>
      run('TRIAL', async (): Promise<void> => {
        await startTrial();
        setProfile(await getProfile());
      }),
    buy: async (offer: PremiumOffer): Promise<void> => {
      await run('PURCHASE', async (): Promise<void> => {
        if (userId === undefined || !(await buyPremium(userId, offer))) return;
        await finishActivation();
      });
    },
    restore: async (): Promise<void> => {
      await run('RESTORE', async (): Promise<void> => {
        if (userId === undefined) return;
        if (!(await restorePremium(userId))) {
          throw new ApiError(NOTHING_TO_RESTORE);
        }
        await finishActivation();
      });
    },
    activate: async (): Promise<void> => {
      await run('ACTIVATION', finishActivation);
    },
  };
};
