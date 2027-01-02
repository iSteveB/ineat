import type { LucideIcon } from 'lucide-react-native';
import Refrigerator from 'lucide-react-native/icons/refrigerator';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Users from 'lucide-react-native/icons/users';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { ExpiryBadge } from '@/components/expiry-badge';
import { useNavigationBarSpace } from '@/components/navigation-bar';
import { PaywallButton } from '@/components/paywall-button';
import { SAMPLE_ITEMS } from '@/components/premium-preview';
import { RecipeIngredients } from '@/components/recipe-ingredients';
import { RecipeStats } from '@/components/recipe-stats';
import { COLORS } from '@/lib/colors';
import { getPaywallHref } from '@/lib/paywall';
import type { Profile } from '@/lib/profile';
import { getDaysLeft, getExpiry, listStock } from '@/lib/stock';
import type { Expiry, StockItem } from '@/lib/stock';
import { canStartTrial } from '@/lib/subscription';

const MAX_ITEMS = 3;
/** Rarement le point de départ d'un repas. */
const IGNORED_CATEGORIES: readonly string[] = ['autres', 'boissons'];

const SAMPLE_INGREDIENTS: ComponentProps<
  typeof RecipeIngredients
>['ingredients'] = [
  { name: 'Tomates cerises', quantity: 250, unit: 'g', source: 'INVENTORY' },
  { name: 'Mozzarella', quantity: 125, unit: 'g', source: 'INVENTORY' },
  { name: 'Œufs', quantity: 2, source: 'INVENTORY' },
  { name: 'Pâte brisée', quantity: 1, source: 'MISSING' },
];

const DETAILS: { icon: LucideIcon; text: string }[] = [
  {
    icon: Refrigerator,
    text: 'Avec votre stock seulement, ou quelques courses en plus',
  },
  { icon: Users, text: 'Pour le nombre de personnes à votre table' },
  { icon: ShieldCheck, text: 'En tenant compte de vos allergies' },
];

interface TeaserItem {
  name: string;
  detail: Expiry;
}

/** Les produits à cuisiner d'abord, sans ceux qui sont déjà périmés. */
const getItemsToCook = (items: StockItem[], now: Date): TeaserItem[] =>
  items
    .flatMap(({ expiryDate, product }: StockItem): TeaserItem[] => {
      const slug: string | undefined = product.category?.slug;
      if (!expiryDate || getDaysLeft(expiryDate, now) < 0) return [];
      if (slug !== undefined && IGNORED_CATEGORIES.includes(slug)) return [];
      const detail: Expiry | null = getExpiry(expiryDate, slug, now);
      return detail === null ? [] : [{ name: product.name, detail }];
    })
    .slice(0, MAX_ITEMS);

/** L'onglet Recettes sans Premium : ce qu'il ferait du stock de la personne. */
export function RecipesTeaser({ profile }: { profile: Profile }): ReactElement {
  const router = useRouter();
  const bottomSpace: number = useNavigationBarSpace();
  const [ownItems, setOwnItems] = useState<TeaserItem[] | null>(null);

  useFocusEffect(
    useCallback((): void => {
      listStock().then(
        (items: StockItem[]): void =>
          setOwnItems(getItemsToCook(items, new Date())),
        // Sans le stock, l'exemple suffit.
        (): void => setOwnItems([]),
      );
    }, []),
  );

  const hasOwnItems: boolean = ownItems !== null && ownItems.length > 0;
  const items: TeaserItem[] = hasOwnItems ? (ownItems ?? []) : SAMPLE_ITEMS;
  const canTry: boolean = canStartTrial(profile);
  const openPaywall = (): void =>
    router.push(getPaywallHref(profile, 'RECIPES'));

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="gap-6 p-4"
      contentContainerStyle={{ paddingBottom: bottomSpace }}
    >
      <View className="gap-4 rounded-lg bg-accent-800 p-5 shadow-md">
        <View className="gap-1.5">
          <Text
            accessibilityRole="header"
            className="font-sans-bold text-[26px] leading-[32px] text-surface"
          >
            On mange quoi ce soir ?
          </Text>
          <Text className="font-sans text-base text-accent-100">
            La réponse est déjà dans votre cuisine. InEat trouve des recettes
            avec vos produits, en commençant par ceux qui pressent.
          </Text>
        </View>

        {/* Hauteur gardée le temps de lire le stock. */}
        <View className="min-h-36 gap-2">
          {ownItems !== null && (
            <>
              <Text className="font-sans-medium text-sm text-accent-100">
                {hasOwnItems
                  ? 'À cuisiner en premier chez vous'
                  : 'Par exemple'}
              </Text>
              <View className="rounded-md bg-surface px-3">
                {items.map(
                  ({ name, detail }: TeaserItem, index): ReactElement => (
                    <View
                      key={`${index}-${name}`}
                      className={`flex-row items-center gap-3 py-2 ${index > 0 ? 'border-t border-neutral-200' : ''}`}
                    >
                      <Text
                        numberOfLines={1}
                        className="flex-1 font-sans-medium text-base text-neutral-900"
                      >
                        {name}
                      </Text>
                      <ExpiryBadge expiry={detail} />
                    </View>
                  ),
                )}
              </View>
            </>
          )}
        </View>

        <View className="gap-2">
          <Pressable
            accessibilityRole="button"
            onPress={openPaywall}
            className="h-14 items-center justify-center rounded-full bg-brand-300 px-4 active:opacity-80"
          >
            <Text className="font-sans-semibold text-lg text-neutral-900">
              {canTry ? 'Trouver mes recettes' : 'Débloquer les recettes'}
            </Text>
          </Pressable>
          <Text className="text-center font-sans text-sm text-accent-100">
            {canTry
              ? '3 jours gratuits, sans carte bancaire'
              : 'Inclus avec Premium'}
          </Text>
        </View>
      </View>

      <View className="gap-3">
        <Text accessibilityRole="header" className="type-h2 text-neutral-900">
          Un exemple de recette
        </Text>
        <View className="card gap-3 p-4">
          <View className="flex-row">
            <Badge label="Plat" />
          </View>
          <Text className="type-h3 text-neutral-900">
            Tarte tomates et mozzarella
          </Text>
          <RecipeStats minutes={35} servings={4} difficulty="EASY" />
          <RecipeIngredients ingredients={SAMPLE_INGREDIENTS} />
        </View>
      </View>

      <View className="gap-3">
        <Text accessibilityRole="header" className="type-h2 text-neutral-900">
          Pensées pour vous
        </Text>
        <View className="card gap-4 p-4">
          {DETAILS.map(({ icon: Icon, text }): ReactElement => (
            <View key={text} className="flex-row items-center gap-3">
              <View className="size-10 items-center justify-center rounded-md bg-accent-50">
                <Icon size={20} color={COLORS.accent800} />
              </View>
              <Text className="flex-1 font-sans text-base text-neutral-900">
                {text}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <PaywallButton
        label={canTry ? 'Essayer 3 jours gratuitement' : 'Passer à Premium'}
        onPress={openPaywall}
      />
    </ScrollView>
  );
}
