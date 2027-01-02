import type { LucideIcon } from 'lucide-react-native';
import ChefHat from 'lucide-react-native/icons/chef-hat';
import Leaf from 'lucide-react-native/icons/leaf';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import Wallet from 'lucide-react-native/icons/wallet';
import X from 'lucide-react-native/icons/x';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BillingToggle } from '@/components/billing-toggle';
import { ErrorNotice } from '@/components/error-notice';
import { PlanNotice } from '@/components/plan-notice';
import { PremiumPreview } from '@/components/premium-preview';
import { TextLink } from '@/components/text-link';
import { COLORS } from '@/lib/colors';
import { getYearlyDiscount, isStoreConfigured } from '@/lib/purchases';
import {
  canStartTrial,
  hasPaidPlan,
  PRICES,
  YEARLY_DISCOUNT,
} from '@/lib/subscription';
import type { BillingInterval } from '@/lib/subscription';
import { usePremiumCheckout } from '@/lib/use-premium-checkout';

/** Place nécessaire entre la croix et le prix pour montrer l'exemple. */
const FULL_PREVIEW_HEIGHT = 460;
const COMPACT_PREVIEW_HEIGHT = 416;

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

interface CheckoutAction {
  label: string;
  hint: string;
  /** `null` tant que rien n'est à vendre. */
  onPress: (() => void) | null;
}

/** L'offre Premium, en plein écran. */
export default function PremiumScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Mesurée : sur Android, la hauteur de la fenêtre exclut parfois les barres.
  const [contentHeight, setContentHeight] = useState<number>(0);
  const {
    profile,
    offers,
    isLoading,
    task,
    isAwaitingActivation,
    error,
    reload,
    tryForFree,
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
  const canTry: boolean = profile !== null && canStartTrial(profile);

  const startFreeTrial = async (): Promise<void> => {
    if (await tryForFree()) router.replace('/parametres/abonnement');
  };

  const getAction = (): CheckoutAction => {
    if (isAwaitingActivation) {
      return {
        label: isBusy ? 'Activation…' : 'Activer mon abonnement',
        hint: 'Votre abonnement est payé. Il ne reste qu’à l’activer.',
        onPress: (): void => void activate(),
      };
    }
    if (canTry) {
      return {
        label:
          task === 'TRIAL' ? 'Activation…' : 'Essayer 3 jours gratuitement',
        hint: 'Sans carte bancaire. Rien n’est débité après l’essai.',
        onPress: (): void => void startFreeTrial(),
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
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: isBusy, disabled: onPress === null }}
          disabled={onPress === null || isBusy}
          onPress={onPress ?? undefined}
          className="h-14 flex-row items-center justify-center gap-2 rounded-full bg-accent-600 shadow-md active:bg-accent-800 disabled:opacity-50"
        >
          {isBusy && <ActivityIndicator size="small" color={COLORS.surface} />}
          <Text className="font-sans-semibold text-lg text-surface">
            {label}
          </Text>
        </Pressable>
        <Text className="text-center font-sans text-xs text-neutral-600">
          {actionHint}
        </Text>
        {offer !== null && !isAwaitingActivation && (
          <View className="flex-row justify-center gap-6">
            {canTry && (
              <TextLink
                label="S’abonner maintenant"
                isDisabled={isBusy}
                onPress={(): void => void buy(offer)}
              />
            )}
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
    <View
      className="flex-1 bg-[#fefaf3]"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 8 }}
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
        contentContainerClassName="grow justify-evenly gap-4 px-5 pb-2"
        onLayout={({ nativeEvent }: LayoutChangeEvent): void =>
          setContentHeight(nativeEvent.layout.height)
        }
      >
        <View className="items-center gap-4">
          {contentHeight >= COMPACT_PREVIEW_HEIGHT && (
            <PremiumPreview isCompact={contentHeight < FULL_PREVIEW_HEIGHT} />
          )}
          <Text
            accessibilityRole="header"
            className="text-center font-sans-bold text-[30px] leading-[36px] text-neutral-900"
          >
            Vos courses rangées.{'\n'}
            <Text className="text-accent-600">Vos repas trouvés.</Text>
          </Text>
        </View>
        <View className="gap-2">
          {BENEFITS.map(({ icon: Icon, start, strong }): ReactElement => (
            <View key={strong} className="flex-row items-center gap-4">
              <View className="size-10 items-center justify-center rounded-md bg-accent-600">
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
      </View>
    </View>
  );
}
