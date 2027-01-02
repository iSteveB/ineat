import type { LucideIcon } from 'lucide-react-native';
import ChefHat from 'lucide-react-native/icons/chef-hat';
import Package from 'lucide-react-native/icons/package';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { ExpiryBadge } from '@/components/expiry-badge';
import { COLORS } from '@/lib/colors';
import type { PaywallSource } from '@/lib/paywall';
import type { Expiry } from '@/lib/stock';

interface PreviewItem {
  name: string;
  /** Une péremption, ou un simple mot. */
  detail: Expiry | string;
}

interface Preview {
  label: string;
  items: PreviewItem[];
  icon: LucideIcon;
  title: string;
  description: string;
}

export const SAMPLE_ITEMS: { name: string; detail: Expiry }[] = [
  {
    name: 'Tomates cerises',
    detail: { level: 'CRITICAL', label: 'Demain' },
  },
  {
    name: 'Mozzarella',
    detail: { level: 'WARNING', label: 'Dans 3 jours' },
  },
];

const RECIPE: Preview = {
  label:
    'Exemple : des tomates et de la mozzarella bientôt périmées deviennent une tarte prête en 35 minutes.',
  items: SAMPLE_ITEMS,
  icon: ChefHat,
  title: 'Tarte tomates et mozzarella',
  description: '35 min · avec ce que vous avez déjà',
};

const PREVIEWS: Record<PaywallSource, Preview> = {
  WELCOME: RECIPE,
  RECIPES: RECIPE,
  DEFAULT: RECIPE,
  DRIVE: {
    label:
      'Exemple : les 24 produits d’une commande drive sont ajoutés au stock d’un coup, avec leur rangement.',
    items: [
      { name: 'Yaourts nature', detail: 'Réfrigérateur' },
      { name: 'Coquillettes', detail: 'Placard' },
    ],
    icon: ShoppingBasket,
    title: '24 produits ajoutés d’un coup',
    description: 'Dates, prix et rangement déjà remplis',
  },
  STOCK: {
    label:
      'La formule gratuite s’arrête à 50 produits, Premium va jusqu’à 500.',
    items: [{ name: 'Formule gratuite', detail: '50 produits' }],
    icon: Package,
    title: 'Premium : 500 produits',
    description: 'Dix fois plus de place pour vos courses',
  },
};

interface PremiumPreviewProps {
  source: PaywallSource;
  /** Sur un petit écran, une seule ligne pour garder le reste visible. */
  isCompact: boolean;
}

/** Exemple fictif de ce que Premium apporte. */
export function PremiumPreview({
  source,
  isCompact,
}: PremiumPreviewProps): ReactElement {
  const { label, items, icon: Icon, title, description } = PREVIEWS[source];
  const visibleItems: PreviewItem[] = isCompact ? items.slice(0, 1) : items;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="w-full"
    >
      {visibleItems.map(
        ({ name, detail }: PreviewItem, index: number): ReactElement => (
          <View
            key={name}
            className={`card flex-row items-center gap-3 px-4 pb-4 pt-2.5 ${index === 0 ? 'mx-6' : '-mt-2 mx-3'}`}
          >
            <Text
              numberOfLines={1}
              className="flex-1 font-sans-medium text-base leading-7 text-neutral-900"
            >
              {name}
            </Text>
            {typeof detail === 'string' ? (
              <Badge label={detail} />
            ) : (
              <ExpiryBadge expiry={detail} />
            )}
          </View>
        ),
      )}
      <View className="-mt-2 flex-row items-center gap-3 rounded-lg bg-accent-800 px-4 py-3.5 shadow-md">
        <Icon size={24} color={COLORS.surface} />
        <View className="flex-1">
          <Text
            numberOfLines={1}
            className="font-sans-semibold text-base text-surface"
          >
            {title}
          </Text>
          <Text numberOfLines={1} className="font-sans text-sm text-accent-100">
            {description}
          </Text>
        </View>
      </View>
    </View>
  );
}
