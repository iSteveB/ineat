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

/** Les prix du site, affichés tant que le store n'a pas donné les siens. */
export const PRICES: Record<BillingInterval, { price: string; hint: string }> =
  {
    YEARLY: { price: '59,99 € par an', hint: 'soit 5,00 € par mois' },
    MONTHLY: { price: '5,99 € par mois', hint: 'sans engagement' },
  };
export const YEARLY_DISCOUNT = '−16 %';

export const TRIAL_DAYS = 3;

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

/** Un abonnement payé ne se vend pas deux fois ; un essai, si. */
export const hasPaidPlan = (profile: Profile): boolean =>
  profile.effectivePlan === 'PREMIUM' && profile.subscriptionPlan === 'PREMIUM';

const STORE_SUBSCRIPTIONS = {
  APP_STORE: {
    name: 'l’App Store',
    url: 'https://apps.apple.com/account/subscriptions',
  },
  PLAY_STORE: {
    name: 'Google Play',
    url: 'https://play.google.com/store/account/subscriptions',
  },
} as const;

/** Le store où se gère l'abonnement, ou `null` s'il a été pris sur le site. */
export const getSubscriptionStore = ({
  subscriptionProvider,
}: Profile): { name: string; url: string } | null =>
  subscriptionProvider === 'APP_STORE' || subscriptionProvider === 'PLAY_STORE'
    ? STORE_SUBSCRIPTIONS[subscriptionProvider]
    : null;

/** Page sécurisée où gérer ou résilier un abonnement pris sur le site. */
export const getPortalUrl = async (): Promise<string> =>
  (await fetchApi(PortalSchema, '/billing/portal', { method: 'POST' })).data
    .url;
