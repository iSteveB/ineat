import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';
import type {
  CustomerInfo,
  PurchasesError,
  PurchasesPackage,
} from 'react-native-purchases';
import { z } from 'zod';

import { ApiError, fetchApi } from '@/lib/api';
import type { BillingInterval } from '@/lib/subscription';

/** Doit porter le même nom dans RevenueCat et dans le backend. */
const PREMIUM_ENTITLEMENT = 'premium';
const ACTIVATION_ATTEMPTS = 3;
const ACTIVATION_DELAY_MS = 1_500;

const TEST_KEY: string | undefined =
  process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY;
const STORE_KEY: string | undefined =
  Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
// Une clé de test ferme volontairement l'app publiée : jamais hors développement.
const API_KEY: string | undefined = (__DEV__ && TEST_KEY) || STORE_KEY;

/** Faux tant que les achats ne sont pas configurés : rien n'est vendu. */
export const isStoreConfigured: boolean = Boolean(API_KEY);

const PURCHASE_ERROR = 'Le paiement n’a pas abouti. Réessayez dans un instant.';
const PENDING_ERROR =
  'Votre paiement attend une validation. Premium s’activera dès qu’elle sera faite.';
const ALREADY_OWNED_ERROR =
  'Cet abonnement est déjà lié à votre compte App Store ou Google Play. Touchez « Restaurer mes achats ».';
const RESTORE_ERROR =
  'Vos achats n’ont pas pu être restaurés. Réessayez dans un instant.';

export interface PremiumOffer {
  /** Prix du store, dans la devise du compte. */
  price: string;
  hint: string;
  storePackage: PurchasesPackage;
}
export type PremiumOffers = Record<BillingInterval, PremiumOffer>;

let configuredUserId: string | null = null;

/** Rattache les achats au compte InEat, jamais à l'appareil seul. */
const connect = async (userId: string): Promise<void> => {
  if (!API_KEY) throw new ApiError(PURCHASE_ERROR);
  if (configuredUserId === userId) return;
  if (await Purchases.isConfigured()) await Purchases.logIn(userId);
  else Purchases.configure({ apiKey: API_KEY, appUserID: userId });
  configuredUserId = userId;
};

const hasPremium = ({ entitlements }: CustomerInfo): boolean =>
  entitlements.active[PREMIUM_ENTITLEMENT] !== undefined;

/** Les deux formules à vendre, ou `null` si le store ne les propose pas. */
export const loadPremiumOffers = async (
  userId: string,
): Promise<PremiumOffers | null> => {
  await connect(userId);
  const { current } = await Purchases.getOfferings();
  if (!current?.annual || !current.monthly) return null;

  const { priceString, pricePerMonthString } = current.annual.product;
  return {
    YEARLY: {
      price: `${priceString} par an`,
      hint: pricePerMonthString
        ? `soit ${pricePerMonthString} par mois`
        : 'sans engagement au-delà',
      storePackage: current.annual,
    },
    MONTHLY: {
      price: `${current.monthly.product.priceString} par mois`,
      hint: 'sans engagement',
      storePackage: current.monthly,
    },
  };
};

/** L'économie réelle de la formule annuelle, arrondie vers le bas. */
export const getYearlyDiscount = ({
  YEARLY,
  MONTHLY,
}: PremiumOffers): string | null => {
  const fullPrice: number = MONTHLY.storePackage.product.price * 12;
  const percent: number = Math.floor(
    (1 - YEARLY.storePackage.product.price / fullPrice) * 100,
  );
  return percent > 0 ? `−${percent} %` : null;
};

/** Vrai si le store connaît déjà un abonnement Premium pour ce compte. */
export const ownsPremium = async (userId: string): Promise<boolean> => {
  await connect(userId);
  return hasPremium(await Purchases.getCustomerInfo());
};

/** Ouvre le paiement du store. Répond `false` si la personne renonce. */
export const buyPremium = async (
  userId: string,
  { storePackage }: PremiumOffer,
): Promise<boolean> => {
  try {
    await connect(userId);
    await Purchases.purchasePackage(storePackage);
    return true;
  } catch (error) {
    const { code } = error as Partial<PurchasesError>;
    const codes = Purchases.PURCHASES_ERROR_CODE;
    if (code === codes.PURCHASE_CANCELLED_ERROR) return false;
    if (code === codes.PAYMENT_PENDING_ERROR) throw new ApiError(PENDING_ERROR);
    if (
      code === codes.PRODUCT_ALREADY_PURCHASED_ERROR ||
      code === codes.RECEIPT_ALREADY_IN_USE_ERROR
    ) {
      throw new ApiError(ALREADY_OWNED_ERROR);
    }
    throw new ApiError(PURCHASE_ERROR);
  }
};

/** Retrouve un abonnement déjà payé, par exemple sur un nouveau téléphone. */
export const restorePremium = async (userId: string): Promise<boolean> => {
  try {
    await connect(userId);
    return hasPremium(await Purchases.restorePurchases());
  } catch {
    throw new ApiError(RESTORE_ERROR);
  }
};

const SyncSchema = z.object({ data: z.object({ isActive: z.boolean() }) });

/** Demande au backend de relire l'abonnement : lui seul active Premium. */
export const activatePremium = async (): Promise<boolean> => {
  for (let attempt = 1; ; attempt += 1) {
    const { data } = await fetchApi(SyncSchema, '/billing/store/sync', {
      method: 'POST',
    });
    if (data.isActive || attempt === ACTIVATION_ATTEMPTS) return data.isActive;
    await new Promise<void>((resolve: () => void): void => {
      setTimeout(resolve, ACTIVATION_DELAY_MS);
    });
  }
};
