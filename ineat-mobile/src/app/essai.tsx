import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { ErrorNotice } from '@/components/error-notice';
import { PaywallButton } from '@/components/paywall-button';
import { PaywallLayout } from '@/components/paywall-layout';
import { PremiumBenefits } from '@/components/premium-benefits';
import { useProfile } from '@/components/profile-provider';
import { TextLink } from '@/components/text-link';
import { TrialTimeline } from '@/components/trial-timeline';
import { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { getPaywallHref, toPaywallSource } from '@/lib/paywall';
import type { PaywallSource } from '@/lib/paywall';
import { getProfile } from '@/lib/profile';
import {
  canStartTrial,
  getSubscriptionState,
  startTrial,
  TRIAL_DAYS,
} from '@/lib/subscription';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Où mène l'essai une fois lancé. `null` revient à l'écran d'origine. */
const NEXT_STEPS: Record<PaywallSource, { label: string; href: Href | null }> =
  {
    WELCOME: { label: 'Découvrir InEat', href: '/' },
    RECIPES: { label: 'Trouver une recette', href: '/recettes' },
    DRIVE: { label: 'Récupérer mes courses', href: '/carrefour' },
    STOCK: { label: 'Continuer', href: null },
    DEFAULT: { label: 'Continuer', href: null },
  };

/** L'essai gratuit de trois jours, sans prix ni abonnement. */
export default function TrialScreen(): ReactElement {
  const router = useRouter();
  const source: PaywallSource = toPaywallSource(
    useLocalSearchParams<{ source?: string }>().source,
  );
  const { profile, setProfile } = useProfile();
  const [endsAt] = useState<string>((): string =>
    new Date(Date.now() + TRIAL_DAYS * DAY_MS).toISOString(),
  );
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const start = async (): Promise<void> => {
    setError(null);
    setIsStarting(true);
    try {
      await startTrial();
      setProfile(await getProfile());
    } catch (startError) {
      setError(getErrorMessage(startError));
    } finally {
      setIsStarting(false);
    }
  };

  const proceed = (): void => {
    const { href } = NEXT_STEPS[source];
    if (href !== null) router.dismissTo(href);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (profile !== null && getSubscriptionState(profile) === 'TRIAL') {
    return (
      <PaywallLayout
        source={source}
        title={['C’est parti,', 'Premium est à vous.']}
        footer={
          <>
            <PaywallButton label={NEXT_STEPS[source].label} onPress={proceed} />
            <Text className="text-center font-sans text-xs text-neutral-600">
              {`Essai gratuit jusqu’au ${formatDate(profile.trialEndsAt ?? endsAt)}, sans engagement.`}
            </Text>
          </>
        }
      >
        <PremiumBenefits source={source} />
      </PaywallLayout>
    );
  }

  if (profile !== null && !canStartTrial(profile)) {
    return <Redirect href={getPaywallHref(profile, source)} />;
  }

  const isWelcome: boolean = source === 'WELCOME';
  return (
    <PaywallLayout
      source={source}
      footer={
        <>
          {error !== null && <ErrorNotice message={error} />}
          <PaywallButton
            label={isStarting ? 'Activation…' : 'Essayer 3 jours gratuitement'}
            isBusy={isStarting}
            onPress={(): void => void start()}
          />
          <Text className="text-center font-sans text-xs text-neutral-600">
            {isWelcome
              ? `Sans carte bancaire. Retour au gratuit le ${formatDate(endsAt)}.`
              : 'Sans carte bancaire. Rien n’est débité après l’essai.'}
          </Text>
          {isWelcome && (
            <View className="items-center py-1">
              <TextLink
                label="Continuer avec la formule gratuite"
                isDisabled={isStarting}
                onPress={(): void => router.replace('/')}
              />
            </View>
          )}
        </>
      }
    >
      {isWelcome ? (
        <PremiumBenefits source={source} />
      ) : (
        <TrialTimeline source={source} endsAt={endsAt} />
      )}
    </PaywallLayout>
  );
}
