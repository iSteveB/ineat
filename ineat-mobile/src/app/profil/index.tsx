import BookMarked from 'lucide-react-native/icons/book-marked';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import CreditCard from 'lucide-react-native/icons/credit-card';
import FileDown from 'lucide-react-native/icons/file-down';
import ImageIcon from 'lucide-react-native/icons/image';
import Target from 'lucide-react-native/icons/target';
import Utensils from 'lucide-react-native/icons/utensils';
import WandSparkles from 'lucide-react-native/icons/wand-sparkles';
import WheatOff from 'lucide-react-native/icons/wheat-off';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Badge } from '@/components/badge';
import { ErrorNotice } from '@/components/error-notice';
import { ProfileRow } from '@/components/profile-row';
import { useProfile } from '@/components/profile-provider';
import { SpendingChart } from '@/components/spending-chart';
import { StatCard } from '@/components/stat-card';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { getDietaryLabel } from '@/lib/dietary';
import { plural } from '@/lib/format';
import { getInitials, getProfileInsights, GOAL_LABELS } from '@/lib/profile';
import type { MonthlySpending, Profile, ProfileInsights } from '@/lib/profile';

const NO_RESTRICTION = 'Pas d’allergie ni de régime';

export default function ProfileScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, refresh: refreshProfile } = useProfile();
  const [insights, setInsights] = useState<ProfileInsights | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (): Promise<void> => {
    try {
      const [loaded] = await Promise.all([
        getProfileInsights(),
        refreshProfile(),
      ]);
      setInsights(loaded);
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [refreshProfile]);

  useFocusEffect(
    useCallback((): void => {
      void loadData();
    }, [loadData]),
  );

  const refresh = async (): Promise<void> => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  const openRecipes = (): void => router.navigate('/recettes');
  const openPersonalInfo = (): void => router.push('/profil/informations');

  const renderProfile = (current: Profile): ReactElement => {
    const isPremium: boolean = current.effectivePlan === 'PREMIUM';
    const planLabel: string = isPremium ? 'Premium' : 'Gratuit';
    const name: string = `${current.firstName} ${current.lastName}`.trim();
    const restrictions: string[] = [
      ...current.preferences.allergens,
      ...current.preferences.diets,
    ].map(getDietaryLabel);
    const { capabilities } = current;

    return (
      <>
        <View className="card items-center gap-4 p-6">
          <View className="size-24 items-center justify-center overflow-hidden rounded-full bg-brand-100">
            {current.avatarUrl ? (
              <Image
                source={{ uri: current.avatarUrl }}
                accessibilityIgnoresInvertColors
                accessibilityLabel="Photo de profil"
                className="size-full"
              />
            ) : (
              <Text
                allowFontScaling={false}
                className="font-sans-semibold text-2xl text-brand-800"
              >
                {getInitials(name)}
              </Text>
            )}
          </View>
          <View className="items-center">
            <Text
              accessibilityRole="header"
              className="type-h1 text-center text-neutral-900"
            >
              {name}
            </Text>
            <Text className="mb-3 mt-1 text-center font-sans text-base text-neutral-600">
              {current.email}
            </Text>
            <Badge
              label={planLabel}
              variant={isPremium ? 'premium' : 'default'}
            />
          </View>
        </View>

        {insights !== null && (
          <View className="flex-row gap-3">
            <StatCard
              icon={BookMarked}
              tone="accent"
              value={String(insights.recipes.saved)}
              label={plural(
                insights.recipes.saved,
                'recette enregistrée',
                'recettes enregistrées',
              )}
              onPress={openRecipes}
            />
            <StatCard
              icon={CircleCheck}
              tone="accent"
              value={String(insights.recipes.completed)}
              label={plural(
                insights.recipes.completed,
                'recette réalisée',
                'recettes réalisées',
              )}
              onPress={openRecipes}
            />
          </View>
        )}

        <WidgetCard title="Ma personnalisation">
          <ProfileRow
            icon={Utensils}
            label="Personnes à table"
            value={String(current.defaultServings)}
            isFirst
            onPress={openPersonalInfo}
          />
          <ProfileRow
            icon={Target}
            label="Objectif principal"
            value={
              current.primaryGoal
                ? GOAL_LABELS[current.primaryGoal]
                : 'Choisir un objectif'
            }
            onPress={openPersonalInfo}
          />
          <ProfileRow
            icon={WheatOff}
            label="Allergies et régimes"
            value={restrictions.join(', ') || NO_RESTRICTION}
            onPress={(): void => router.push('/profil/restrictions')}
          >
            {restrictions.length > 0 && (
              <View className="mt-1 flex-row flex-wrap gap-1.5">
                {restrictions.map((label: string): ReactElement => (
                  <Badge key={label} label={label} />
                ))}
              </View>
            )}
          </ProfileRow>
        </WidgetCard>

        <WidgetCard title="Formule et quotas">
          <ProfileRow
            icon={CreditCard}
            label="Formule actuelle"
            value={planLabel}
            isFirst
          />
          <ProfileRow
            icon={WandSparkles}
            label="Idées de recettes restantes"
            value={String(capabilities.aiRecipeGenerationRemaining)}
            onPress={openRecipes}
          />
          <ProfileRow
            icon={FileDown}
            label="Imports Drive restants"
            value={String(capabilities.driveImportsRemaining)}
            onPress={(): void => router.push('/carrefour')}
          />
          <ProfileRow
            icon={ImageIcon}
            label="Images de recettes restantes"
            value={String(capabilities.aiRecipeImageGenerationRemaining)}
            onPress={openRecipes}
          />
        </WidgetCard>

        {insights !== null && (
          <WidgetCard
            title="Évolution des dépenses"
            subtitle="Six derniers mois"
            action={{
              label: 'Budget',
              onPress: (): void => router.navigate('/budget'),
            }}
          >
            {insights.spendingTrend.some(
              ({ total }: MonthlySpending): boolean => total > 0,
            ) ? (
              <SpendingChart data={insights.spendingTrend} />
            ) : (
              <Text className="font-sans text-sm text-neutral-600">
                Pas encore de dépenses. Ajoutez un produit avec son prix pour
                commencer.
              </Text>
            )}
          </WidgetCard>
        )}
      </>
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="gap-4 p-4"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={(): void => void refresh()}
        />
      }
    >
      <BackLink label="Retour" />
      {error !== null && (
        <ErrorNotice
          message={error}
          onRetry={(): void => {
            setError(null);
            void loadData();
          }}
        />
      )}
      {profile !== null && renderProfile(profile)}
      {profile === null && error === null && (
        <ActivityIndicator
          size="large"
          color={COLORS.accent600}
          className="py-16"
        />
      )}
    </ScrollView>
  );
}
