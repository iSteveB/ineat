import type { LucideIcon } from 'lucide-react-native';
import ChefHat from 'lucide-react-native/icons/chef-hat';
import Leaf from 'lucide-react-native/icons/leaf';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import Wallet from 'lucide-react-native/icons/wallet';
import X from 'lucide-react-native/icons/x';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import basketImage from '@/assets/images/premium-basket.jpg';
import { BillingToggle } from '@/components/billing-toggle';
import { ErrorNotice } from '@/components/error-notice';
import { PlanNotice } from '@/components/plan-notice';
import { useProfile } from '@/components/profile-provider';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { getProfile } from '@/lib/profile';
import { canStartTrial, PRICES, startTrial } from '@/lib/subscription';
import type { BillingInterval } from '@/lib/subscription';

/** Hauteur prise par tout le reste : l'image occupe ce qu'il en reste. */
const CONTENT_HEIGHT = 590;
const IMAGE_RATIO = 720 / 622;

const BENEFITS: { icon: LucideIcon; start: string; strong: string }[] = [
  {
    icon: ChefHat,
    start: 'Créez des ',
    strong: 'recettes personnalisées',
  },
  {
    icon: Leaf,
    start: 'Réduisez ',
    strong: 'le gaspillage alimentaire',
  },
  {
    icon: ShoppingBasket,
    start: 'Importez ',
    strong: 'vos courses Drive',
  },
  {
    icon: Wallet,
    start: 'Suivez ',
    strong: 'votre budget sans y penser',
  },
];

/** L'offre Premium, en plein écran. */
export default function PremiumScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { profile, setProfile } = useProfile();
  const [billingInterval, setBillingInterval] =
    useState<BillingInterval>('YEARLY');
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      setProfile(await getProfile());
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [setProfile]);

  const hasProfile: boolean = profile !== null;
  useEffect((): void => {
    if (!hasProfile) void loadProfile();
  }, [hasProfile, loadProfile]);

  const activateTrial = async (): Promise<void> => {
    setError(null);
    setIsStarting(true);
    try {
      await startTrial();
      // Premium actif, l'écran laisse la place à la page d'abonnement.
      setProfile(await getProfile());
    } catch (trialError) {
      setError(getErrorMessage(trialError));
    } finally {
      setIsStarting(false);
    }
  };

  if (profile?.effectivePlan === 'PREMIUM') {
    return <Redirect href="/parametres/abonnement" />;
  }

  const { price, hint } = PRICES[billingInterval];
  const canTry: boolean = profile !== null && canStartTrial(profile);
  const imageHeight: number = Math.min(
    190,
    Math.max(110, height - insets.top - insets.bottom - CONTENT_HEIGHT),
  );

  const renderAction = (): ReactElement | null => {
    if (profile === null) {
      return error === null ? (
        <ActivityIndicator size="large" color={COLORS.accent600} />
      ) : null;
    }
    return (
      <>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: isStarting, disabled: !canTry }}
          disabled={!canTry || isStarting}
          onPress={(): void => void activateTrial()}
          className="h-14 flex-row items-center justify-center gap-2 rounded-full bg-accent-600 shadow-md active:bg-accent-800 disabled:opacity-50"
        >
          {isStarting && (
            <ActivityIndicator size="small" color={COLORS.surface} />
          )}
          <Text className="font-sans-semibold text-lg text-surface">
            {isStarting
              ? 'Activation…'
              : canTry
                ? 'Essayer 3 jours gratuitement'
                : 'Passer à Premium'}
          </Text>
        </Pressable>
        <Text className="text-center font-sans text-xs text-neutral-600">
          {canTry
            ? 'Sans carte bancaire. Rien n’est débité après l’essai.'
            : 'L’abonnement depuis l’app arrive bientôt.'}
        </Text>
      </>
    );
  };

  return (
    <View
      className="flex-1 bg-[#fefaf3]"
      style={{ paddingTop: insets.top + 4, paddingBottom: insets.bottom + 16 }}
    >
      <Pressable
        accessibilityLabel="Fermer"
        accessibilityRole="button"
        onPress={(): void =>
          router.canGoBack() ? router.back() : router.replace('/')
        }
        className="ml-2 size-11 items-center justify-center rounded-full active:opacity-60"
      >
        <X size={24} color={COLORS.neutral900} />
      </Pressable>

      <ScrollView
        className="flex-1"
        contentContainerClassName="grow justify-evenly gap-5 px-5 pb-4"
      >
        <View className="items-center">
          <Image
            source={basketImage}
            accessibilityIgnoresInvertColors
            resizeMode="contain"
            style={{ width: imageHeight * IMAGE_RATIO, height: imageHeight }}
          />
          <Text
            accessibilityRole="header"
            className="text-center font-sans-bold text-[30px] leading-[36px] text-neutral-900"
          >
            Vos courses rangées.{'\n'}
            <Text className="text-accent-600">Vos repas trouvés.</Text>
          </Text>
        </View>
        <View className="gap-3.5">
          {BENEFITS.map(({ icon: Icon, start, strong }): ReactElement => (
            <View key={strong} className="flex-row items-center gap-4">
              <View className="size-11 items-center justify-center rounded-md bg-accent-600">
                <Icon size={22} color={COLORS.surface} />
              </View>
              <Text className="flex-1 font-sans text-base text-neutral-900">
                {start}
                <Text className="font-sans-bold">{strong}</Text>
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View className="gap-3 px-5 pt-2">
        {profile !== null && <PlanNotice profile={profile} />}
        {error !== null && (
          <ErrorNotice
            message={error}
            onRetry={
              profile === null ? (): void => void loadProfile() : undefined
            }
          />
        )}
        <BillingToggle value={billingInterval} onChange={setBillingInterval} />
        <Text
          accessibilityLiveRegion="polite"
          className="text-center font-sans text-base text-neutral-900"
        >
          <Text className="font-sans-bold">{price}</Text>, {hint}
        </Text>
        {renderAction()}
      </View>
    </View>
  );
}
