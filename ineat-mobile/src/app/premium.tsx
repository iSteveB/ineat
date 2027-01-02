import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { BillingToggle } from '@/components/billing-toggle';
import { ErrorNotice } from '@/components/error-notice';
import { PaywallButton } from '@/components/paywall-button';
import { PaywallLayout } from '@/components/paywall-layout';
import { PlanNotice } from '@/components/plan-notice';
import { PremiumBenefits } from '@/components/premium-benefits';
import { TextLink } from '@/components/text-link';
import { COLORS } from '@/lib/colors';
import { toPaywallSource } from '@/lib/paywall';
import type { PaywallSource } from '@/lib/paywall';
import { getYearlyDiscount, isStoreConfigured } from '@/lib/purchases';
import { hasPaidPlan, PRICES, YEARLY_DISCOUNT } from '@/lib/subscription';
import type { BillingInterval } from '@/lib/subscription';
import { usePremiumCheckout } from '@/lib/use-premium-checkout';

interface CheckoutAction {
  label: string;
  hint: string;
  /** `null` tant que rien n'est à vendre. */
  onPress: (() => void) | null;
}

/** L'abonnement Premium et ses prix. L'essai gratuit a son propre écran. */
export default function PremiumScreen(): ReactElement {
  const source: PaywallSource = toPaywallSource(
    useLocalSearchParams<{ source?: string }>().source,
  );
  const {
    profile,
    offers,
    isLoading,
    task,
    isAwaitingActivation,
    error,
    reload,
    buy,
    restore,
    activate,
  } = usePremiumCheckout();
  const [billingInterval, setBillingInterval] =
    useState<BillingInterval>('YEARLY');

  if (profile !== null && hasPaidPlan(profile)) {
    return <Redirect href="/parametres/abonnement" />;
  }

  const isBusy: boolean = task !== null;
  const offer = offers?.[billingInterval] ?? null;
  const { price, hint } = offer ?? PRICES[billingInterval];

  const getAction = (): CheckoutAction => {
    if (isAwaitingActivation) {
      return {
        label: isBusy ? 'Activation…' : 'Activer mon abonnement',
        hint: 'Votre abonnement est payé. Il ne reste qu’à l’activer.',
        onPress: (): void => void activate(),
      };
    }
    return {
      label: task === 'PURCHASE' ? 'Paiement…' : 'Passer à Premium',
      hint:
        offer === null
          ? 'L’abonnement depuis l’app arrive bientôt.'
          : 'Renouvellement automatique, résiliable à tout moment.',
      onPress: offer === null ? null : (): void => void buy(offer),
    };
  };

  const renderAction = (): ReactElement | null => {
    if (isLoading && (profile === null || isStoreConfigured)) {
      return <ActivityIndicator size="large" color={COLORS.accent600} />;
    }
    if (profile === null) return null;
    const { label, hint: actionHint, onPress } = getAction();
    return (
      <>
        <PaywallButton label={label} onPress={onPress} isBusy={isBusy} />
        <Text className="text-center font-sans text-xs text-neutral-600">
          {actionHint}
        </Text>
        {offer !== null && !isAwaitingActivation && (
          <View className="items-center">
            <TextLink
              label="Restaurer mes achats"
              isDisabled={isBusy}
              onPress={(): void => void restore()}
            />
          </View>
        )}
      </>
    );
  };

  return (
    <PaywallLayout
      source={source}
      footer={
        <>
          {profile !== null && <PlanNotice profile={profile} />}
          {error !== null && (
            <ErrorNotice
              message={error}
              onRetry={
                profile === null || (isStoreConfigured && offers === null)
                  ? (): void => void reload()
                  : undefined
              }
            />
          )}
          <BillingToggle
            value={billingInterval}
            yearlyDiscount={
              offers === null ? YEARLY_DISCOUNT : getYearlyDiscount(offers)
            }
            onChange={setBillingInterval}
          />
          <Text
            accessibilityLiveRegion="polite"
            className="text-center font-sans text-base text-neutral-900"
          >
            <Text className="font-sans-bold">{price}</Text>, {hint}
          </Text>
          {/* Hauteur réservée : le haut de l'écran ne bouge pas après le chargement. */}
          <View
            className={`justify-center gap-3 ${isStoreConfigured ? 'min-h-29' : 'min-h-21'}`}
          >
            {renderAction()}
          </View>
        </>
      }
    >
      <PremiumBenefits source={source} />
    </PaywallLayout>
  );
}
