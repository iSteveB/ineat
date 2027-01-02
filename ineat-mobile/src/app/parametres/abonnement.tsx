import CreditCard from 'lucide-react-native/icons/credit-card';
import FileDown from 'lucide-react-native/icons/file-down';
import ImageIcon from 'lucide-react-native/icons/image';
import Package from 'lucide-react-native/icons/package';
import WandSparkles from 'lucide-react-native/icons/wand-sparkles';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { PlanNotice } from '@/components/plan-notice';
import { useProfile } from '@/components/profile-provider';
import { ProfileRow } from '@/components/profile-row';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { formatFullDate } from '@/lib/format';
import { getPaywallHref } from '@/lib/paywall';
import { getProfile } from '@/lib/profile';
import type { Profile } from '@/lib/profile';
import { isStoreConfigured } from '@/lib/purchases';
import {
  getPortalUrl,
  getSubscriptionState,
  getSubscriptionStore,
} from '@/lib/subscription';
import type { SubscriptionState } from '@/lib/subscription';

const getBillingLabel = ({
  billingInterval,
  currentPeriodEndsAt,
}: Profile): string => {
  const interval: string =
    billingInterval === 'YEARLY'
      ? 'Facturation annuelle'
      : billingInterval === 'MONTHLY'
        ? 'Facturation mensuelle'
        : 'Abonnement actif';
  return currentPeriodEndsAt
    ? `${interval}, renouvellement le ${formatFullDate(currentPeriodEndsAt)}.`
    : `${interval}.`;
};

export default function SubscriptionScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useProfile();
  const [isOpeningPortal, setIsOpeningPortal] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [portalError, setPortalError] = useState<string | null>(null);

  const loadProfile = useCallback(async (): Promise<void> => {
    setLoadError(null);
    try {
      setProfile(await getProfile());
    } catch (error) {
      setLoadError(getErrorMessage(error));
    }
  }, [setProfile]);

  useFocusEffect(
    useCallback((): void => {
      void loadProfile();
    }, [loadProfile]),
  );

  const openManagement = async (storeUrl?: string): Promise<void> => {
    setPortalError(null);
    setIsOpeningPortal(true);
    try {
      await Linking.openURL(storeUrl ?? (await getPortalUrl()));
    } catch (error) {
      setPortalError(getErrorMessage(error));
    } finally {
      setIsOpeningPortal(false);
    }
  };

  const renderSubscription = (current: Profile): ReactElement => {
    const state: SubscriptionState = getSubscriptionState(current);
    const isSubscribed: boolean =
      state === 'PREMIUM' || state === 'PREMIUM_ENDING';
    const { capabilities, subscriptionProvider } = current;
    const store = getSubscriptionStore(current);

    return (
      <>
        <PlanNotice profile={current} />
        {portalError !== null && <ErrorNotice message={portalError} />}

        {state === 'TRIAL' && isStoreConfigured && (
          <Button
            label="Garder Premium après l’essai"
            onPress={(): void => router.push('/premium')}
          />
        )}

        {isSubscribed && (
          <View className="card gap-4 p-4">
            <View className="gap-1">
              <Text
                accessibilityRole="header"
                className="type-h3 text-neutral-900"
              >
                Gestion de l’abonnement
              </Text>
              <Text className="font-sans text-sm text-neutral-600">
                {state === 'PREMIUM'
                  ? getBillingLabel(current)
                  : 'Vous pouvez le réactiver avant la fin de la période.'}
                {store !== null && ` Abonnement pris dans ${store.name}.`}
                {subscriptionProvider === 'TEST_STORE' &&
                  ' Achat de test, sans paiement réel.'}
              </Text>
            </View>
            {subscriptionProvider !== 'TEST_STORE' && (
              <Button
                label={isOpeningPortal ? 'Ouverture…' : 'Gérer mon abonnement'}
                icon={CreditCard}
                variant="secondary"
                isBusy={isOpeningPortal}
                onPress={(): void => void openManagement(store?.url)}
              />
            )}
          </View>
        )}

        <WidgetCard title="Vos quotas">
          <ProfileRow
            icon={Package}
            label="Produits en stock"
            value={`${capabilities.inventoryLimit} au maximum`}
            isFirst
          />
          <ProfileRow
            icon={WandSparkles}
            label="Idées de recettes restantes aujourd’hui"
            value={String(capabilities.aiRecipeGenerationRemaining)}
          />
          <ProfileRow
            icon={ImageIcon}
            label="Images de recettes restantes aujourd’hui"
            value={String(capabilities.aiRecipeImageGenerationRemaining)}
          />
          <ProfileRow
            icon={FileDown}
            label="Imports Drive restants"
            value={String(capabilities.driveImportsRemaining)}
          />
        </WidgetCard>
      </>
    );
  };

  // Sans Premium, la page utile est l'offre : les prix, ou l'essai tant que
  // rien n'est à vendre.
  if (profile?.effectivePlan === 'FREE') {
    return (
      <Redirect
        href={
          isStoreConfigured ? '/premium' : getPaywallHref(profile, 'DEFAULT')
        }
      />
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="gap-6 p-4"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <View className="gap-4">
        <BackLink label="Retour" />
        <View className="gap-1">
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Abonnement
          </Text>
          <Text className="font-sans text-base text-neutral-600">
            Merci de cuisiner avec InEat Premium.
          </Text>
        </View>
      </View>

      {loadError !== null && (
        <ErrorNotice
          message={loadError}
          onRetry={(): void => void loadProfile()}
        />
      )}
      {profile !== null
        ? renderSubscription(profile)
        : loadError === null && (
            <ActivityIndicator
              size="large"
              color={COLORS.accent600}
              className="py-16"
            />
          )}
    </ScrollView>
  );
}
