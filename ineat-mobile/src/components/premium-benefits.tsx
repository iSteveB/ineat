import type { LucideIcon } from 'lucide-react-native';
import ChefHat from 'lucide-react-native/icons/chef-hat';
import Leaf from 'lucide-react-native/icons/leaf';
import Package from 'lucide-react-native/icons/package';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import Wallet from 'lucide-react-native/icons/wallet';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';
import type { PaywallSource } from '@/lib/paywall';

interface Benefit {
  icon: LucideIcon;
  start: string;
  strong: string;
}

const RECIPES: Benefit = {
  icon: ChefHat,
  start: 'Créez des ',
  strong: 'recettes personnalisées',
};
const WASTE: Benefit = {
  icon: Leaf,
  start: 'Réduisez ',
  strong: 'le gaspillage alimentaire',
};
const DRIVE: Benefit = {
  icon: ShoppingBasket,
  start: 'Importez ',
  strong: 'vos courses Drive',
};
const BUDGET: Benefit = {
  icon: Wallet,
  start: 'Suivez ',
  strong: 'votre budget sans y penser',
};
const STOCK: Benefit = {
  icon: Package,
  start: 'Gardez ',
  strong: 'jusqu’à 500 produits en stock',
};

/** Ce que la personne cherchait à faire vient en premier. */
const BENEFITS: Record<PaywallSource, Benefit[]> = {
  WELCOME: [RECIPES, WASTE, DRIVE, BUDGET],
  RECIPES: [RECIPES, WASTE, DRIVE, BUDGET],
  DRIVE: [DRIVE, BUDGET, RECIPES, WASTE],
  STOCK: [STOCK, RECIPES, WASTE, DRIVE],
  DEFAULT: [RECIPES, WASTE, DRIVE, BUDGET],
};

export function PremiumBenefits({
  source,
}: {
  source: PaywallSource;
}): ReactElement {
  return (
    <View className="gap-2">
      {BENEFITS[source].map(
        ({ icon: Icon, start, strong }: Benefit): ReactElement => (
          <View key={strong} className="flex-row items-center gap-4">
            <View className="size-10 items-center justify-center rounded-md bg-accent-600">
              <Icon size={22} color={COLORS.surface} />
            </View>
            <Text className="flex-1 font-sans text-base text-neutral-900">
              {start}
              <Text className="font-sans-bold">{strong}</Text>
            </Text>
          </View>
        ),
      )}
    </View>
  );
}
