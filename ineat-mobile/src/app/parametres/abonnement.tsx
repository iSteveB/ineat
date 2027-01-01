import CreditCard from 'lucide-react-native/icons/credit-card';
import FileDown from 'lucide-react-native/icons/file-down';
import ImageIcon from 'lucide-react-native/icons/image';
import Package from 'lucide-react-native/icons/package';
import Sparkles from 'lucide-react-native/icons/sparkles';
import WandSparkles from 'lucide-react-native/icons/wand-sparkles';
import { useFocusEffect } from 'expo-router';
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
import { PlanCard } from '@/components/plan-card';
import { PlanNotice } from '@/components/plan-notice';
import { useProfile } from '@/components/profile-provider';
import { ProfileRow } from '@/components/profile-row';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { formatFullDate } from '@/lib/format';
import { getProfile } from '@/lib/profile';
import type { Profile } from '@/lib/profile';
import {
  canStartTrial,
  getPortalUrl,
  getSubscriptionState,
  startTrial,
} from '@/lib/subscription';
import type { SubscriptionState } from '@/lib/subscription';

const FREE_FEATURES: string[] = [
  'Stock limité à 50 produits',
  'Ajout manuel des produits',
  'Suivi des dates de péremption',
  'Budget alimentaire manuel',
];
const FREE_LIMITATIONS: string[] = [
  'Pas de recettes',
  'Pas d’idées de recettes personnalisées',
  'Pas d’import de facture Drive',
];
// Les quantités suivent les quotas appliqués par le backend.
const PREMIUM_FEATURES: string[] = [
  'Tout ce qu’offre la formule Gratuite',
  'Stock jusqu’à 500 produits',
  'Recettes à partir de votre stock',
  '5 idées de recettes par jour',
  '25 imports Drive par mois',
  'Budget mis à jour automatiquement',
];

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
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useProfile();
  const [busyAction, setBusyAction] = useState<'TRIAL' | 'PORTAL' | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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

  const run = async (
    name: 'TRIAL' | 'PORTAL',
    action: () => Promise<void>,
  ): Promise<void> => {
    setActionError(null);
    setBusyAction(name);
    try {
      await action();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const activateTrial = (): Promise<void> =>
    run('TRIAL', async (): Promise<void> => {
      await startTrial();
      await loadProfile();
    });

  const openPortal = (): Promise<void> =>
    run('PORTAL', async (): Promise<void> => {
      await Linking.openURL(await getPortalUrl());
    });

  const renderSubscription = (current: Profile): ReactElement => {
    const state: SubscriptionState = getSubscriptionState(current);
    const isPremium: boolean = current.effectivePlan === 'PREMIUM';
    const isSubscribed: boolean =
      state === 'PREMIUM' || state === 'PREMIUM_ENDING';
    const { capabilities } = current;

    return (
      <>
        <PlanNotice profile={current} />
        {actionError !== null && <ErrorNotice message={actionError} />}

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
              </Text>
            </View>
            <Button
              label={
                busyAction === 'PORTAL' ? 'Ouverture…' : 'Gérer mon abonnement'
              }
              icon={CreditCard}
              variant="secondary"
              isBusy={busyAction === 'PORTAL'}
              onPress={(): void => void openPortal()}
            />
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

        <View className="gap-3">
          <Text accessibilityRole="header" className="type-h2 text-neutral-900">
            Les formules
          </Text>
          <PlanCard
            name="Premium"
            description="Pour cuisiner ce que vous avez et gagner du temps."
            features={PREMIUM_FEATURES}
            isCurrent={isPremium}
          >
            {canStartTrial(current) && (
              <View className="gap-2">
                <Button
                  label={
                    busyAction === 'TRIAL'
                      ? 'Activation…'
                      : 'Essayer 3 jours gratuitement'
                  }
                  icon={Sparkles}
                  isBusy={busyAction === 'TRIAL'}
                  onPress={(): void => void activateTrial()}
                />
                <Text className="text-center font-sans text-xs text-neutral-600">
                  Sans carte bancaire. Vous repassez ensuite automatiquement à
                  la formule Gratuite.
                </Text>
              </View>
            )}
          </PlanCard>
          <PlanCard
            name="Gratuit"
            description="Pour découvrir InEat."
            features={FREE_FEATURES}
            limitations={FREE_LIMITATIONS}
            isCurrent={!isPremium}
          />
        </View>
      </>
    );
  };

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
            Premium ajoute les idées de recettes, l’import de factures Drive, le
            budget automatique et un stock plus grand.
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
