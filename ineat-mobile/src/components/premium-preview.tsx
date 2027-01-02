import ChefHat from 'lucide-react-native/icons/chef-hat';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { ExpiryBadge } from '@/components/expiry-badge';
import { COLORS } from '@/lib/colors';
import type { Expiry } from '@/lib/stock';

interface PreviewItem {
  name: string;
  expiry: Expiry;
}

const ITEMS: PreviewItem[] = [
  {
    name: 'Tomates cerises',
    expiry: { level: 'CRITICAL', label: 'Demain' },
  },
  {
    name: 'Mozzarella',
    expiry: { level: 'WARNING', label: 'Dans 3 jours' },
  },
];

interface PremiumPreviewProps {
  /** Sur un petit écran, un seul produit pour garder les avantages visibles. */
  isCompact: boolean;
}

/** Exemple fictif : des produits à consommer deviennent une recette. */
export function PremiumPreview({
  isCompact,
}: PremiumPreviewProps): ReactElement {
  const items: PreviewItem[] = isCompact ? ITEMS.slice(0, 1) : ITEMS;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Exemple : des tomates et de la mozzarella bientôt périmées deviennent une tarte prête en 35 minutes."
      className="w-full"
    >
      {items.map(
        ({ name, expiry }: PreviewItem, index: number): ReactElement => (
          <View
            key={name}
            className={`card flex-row items-center gap-3 px-4 pb-4 pt-2.5 ${index === 0 ? 'mx-6' : '-mt-2 mx-3'}`}
          >
            <Text
              numberOfLines={1}
              className="flex-1 font-sans-medium text-base text-neutral-900"
            >
              {name}
            </Text>
            <ExpiryBadge expiry={expiry} />
          </View>
        ),
      )}
      <View className="-mt-2 flex-row items-center gap-3 rounded-lg bg-accent-800 px-4 py-3.5 shadow-md">
        <ChefHat size={24} color={COLORS.surface} />
        <View className="flex-1">
          <Text
            numberOfLines={1}
            className="font-sans-semibold text-base text-surface"
          >
            Tarte tomates et mozzarella
          </Text>
          <Text numberOfLines={1} className="font-sans text-sm text-accent-100">
            35 min · avec ce que vous avez déjà
          </Text>
        </View>
      </View>
    </View>
  );
}
