import { z } from 'zod';

import { fetchApi, requestApi } from '@/lib/api';
import type { Profile } from '@/lib/profile';

/** Situation de l'abonnement, telle que l'écran la présente. */
export type SubscriptionState =
  | 'FREE'
  | 'TRIAL'
  | 'TRIAL_ENDED'
  | 'PREMIUM'
  | 'PREMIUM_ENDING'
  | 'PREMIUM_ENDED';

export const getSubscriptionState = ({
  effectivePlan,
  subscriptionPlan,
  subscriptionStatus,
}: Profile): SubscriptionState => {
  // Le backend peut garder « actif » un essai dont la date est passée.
  const isActive: boolean = effectivePlan === 'PREMIUM';
  if (subscriptionPlan === 'TRIAL') return isActive ? 'TRIAL' : 'TRIAL_ENDED';
  if (subscriptionPlan === 'FREE') return 'FREE';
  if (!isActive) return 'PREMIUM_ENDED';
  return subscriptionStatus === 'CANCELLED' ? 'PREMIUM_ENDING' : 'PREMIUM';
};

export type BillingInterval = 'MONTHLY' | 'YEARLY';

/** Les mêmes prix que sur le site. */
export const PRICES: Record<BillingInterval, { price: string; hint: string }> =
  {
    YEARLY: { price: '59,99 € par an', hint: 'soit 5,00 € par mois' },
    MONTHLY: { price: '5,99 € par mois', hint: 'sans engagement' },
  };
export const YEARLY_DISCOUNT = '−16 %';

export const canStartTrial = (profile: Profile): boolean =>
  profile.subscriptionPlan === 'FREE' && !profile.trialUsedAt;

/** Trois jours de Premium, sans moyen de paiement, une seule fois. */
export const startTrial = async (): Promise<void> => {
  await requestApi('/billing/trial/start', { method: 'POST' });
};

const PortalSchema = z.object({
  data: z.object({
    url: z
      .string()
      .url()
      .refine((url: string): boolean => url.startsWith('https://')),
  }),
});

/** Page sécurisée où gérer ou résilier un abonnement pris sur le site. */
export const getPortalUrl = async (): Promise<string> =>
  (await fetchApi(PortalSchema, '/billing/portal', { method: 'POST' })).data
    .url;
