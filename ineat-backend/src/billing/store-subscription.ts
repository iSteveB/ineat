import { z } from 'zod';
import {
  BillingInterval,
  SubscriptionPlan,
  SubscriptionProvider,
  SubscriptionStatus,
} from '../../prisma/generated/prisma/client';

/** Identifiant du droit Premium dans RevenueCat. */
export const PREMIUM_ENTITLEMENT = 'premium';

const dateField = z.coerce.date().nullish();

const storeSubscriptionSchema = z.object({
  store: z.string(),
  purchase_date: dateField,
  expires_date: dateField,
  grace_period_expires_date: dateField,
  unsubscribe_detected_at: dateField,
  refunded_at: dateField,
  product_plan_identifier: z.string().nullish(),
});

export const storeCustomerSchema = z.object({
  subscriber: z.object({
    entitlements: z.record(
      z.string(),
      z.object({ product_identifier: z.string() }),
    ),
    subscriptions: z.record(z.string(), storeSubscriptionSchema),
  }),
});
export type StoreCustomer = z.infer<typeof storeCustomerSchema>;

export interface StoreSubscriptionState {
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionProvider: SubscriptionProvider;
  billingInterval: BillingInterval | null;
  cancelAtPeriodEnd: boolean;
  subscriptionCancelledAt: Date | null;
  currentPeriodStartedAt: Date | null;
  currentPeriodEndsAt: Date;
}

const PROVIDERS: ReadonlyMap<string, SubscriptionProvider> = new Map<
  string,
  SubscriptionProvider
>([
  ['app_store', SubscriptionProvider.APP_STORE],
  ['mac_app_store', SubscriptionProvider.APP_STORE],
  ['play_store', SubscriptionProvider.PLAY_STORE],
  ['test_store', SubscriptionProvider.TEST_STORE],
]);

export const isStoreProvider = (
  provider?: SubscriptionProvider | null,
): boolean => Boolean(provider) && provider !== SubscriptionProvider.STRIPE;

/** Les durées sont raccourcies en test : seul le nom du produit est fiable. */
const getBillingInterval = (product: string): BillingInterval | null => {
  if (/year|annual/i.test(product)) return BillingInterval.YEARLY;
  if (/month/i.test(product)) return BillingInterval.MONTHLY;
  return null;
};

const latest = (first: Date, second?: Date | null): Date =>
  second && second.getTime() > first.getTime() ? second : first;

/** L'abonnement Premium pris dans un store, ou `null` s'il n'y en a jamais eu. */
export const toStoreSubscriptionState = (
  { subscriber }: StoreCustomer,
  now: Date,
  isTestStoreAllowed: boolean,
): StoreSubscriptionState | null => {
  const entitlement = subscriber.entitlements[PREMIUM_ENTITLEMENT];
  if (!entitlement) return null;

  const product: string = entitlement.product_identifier;
  const subscription = subscriber.subscriptions[product];
  const provider = PROVIDERS.get(subscription?.store ?? '');
  if (!subscription?.expires_date || !provider) return null;
  if (provider === SubscriptionProvider.TEST_STORE && !isTestStoreAllowed) {
    return null;
  }

  const cancelledAt: Date | null =
    subscription.refunded_at ?? subscription.unsubscribe_detected_at ?? null;
  // Pendant un délai de grâce, le store garde l'accès malgré l'échec du paiement.
  const endsAt: Date =
    subscription.refunded_at ??
    latest(subscription.expires_date, subscription.grace_period_expires_date);
  const isActive: boolean = endsAt.getTime() > now.getTime();

  return {
    subscriptionPlan: SubscriptionPlan.PREMIUM,
    subscriptionStatus: !isActive
      ? SubscriptionStatus.EXPIRED
      : cancelledAt
        ? SubscriptionStatus.CANCELLED
        : SubscriptionStatus.ACTIVE,
    subscriptionProvider: provider,
    billingInterval: getBillingInterval(
      `${product} ${subscription.product_plan_identifier ?? ''}`,
    ),
    cancelAtPeriodEnd: isActive && cancelledAt !== null,
    subscriptionCancelledAt: cancelledAt,
    currentPeriodStartedAt: subscription.purchase_date ?? null,
    currentPeriodEndsAt: endsAt,
  };
};
