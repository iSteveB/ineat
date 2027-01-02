import type { LucideIcon } from 'lucide-react-native';
import CalendarCheck from 'lucide-react-native/icons/calendar-check';
import LockOpen from 'lucide-react-native/icons/lock-open';
import Sparkles from 'lucide-react-native/icons/sparkles';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';
import { formatDate } from '@/lib/format';
import type { PaywallSource } from '@/lib/paywall';

const USES: Record<PaywallSource, string> = {
  WELCOME: 'Recettes, courses drive et jusqu’à 500 produits en stock.',
  RECIPES: 'Jusqu’à 5 recherches de recettes par jour, selon votre stock.',
  DRIVE: 'Jusqu’à 3 imports de courses, avec les dates et les prix.',
  STOCK: 'Jusqu’à 500 produits en stock, et des recettes pour les cuisiner.',
  DEFAULT: 'Recettes, courses drive et jusqu’à 500 produits en stock.',
};

interface Step {
  icon: LucideIcon;
  title: string;
  description: string;
}

/** Ce qui se passe du premier au dernier jour de l'essai. */
export function TrialTimeline({
  source,
  endsAt,
}: {
  source: PaywallSource;
  /** Date ISO de la fin de l'essai. */
  endsAt: string;
}): ReactElement {
  const steps: Step[] = [
    {
      icon: LockOpen,
      title: 'Aujourd’hui',
      description: 'Tout Premium se débloque, sans carte bancaire.',
    },
    { icon: Sparkles, title: 'Pendant 3 jours', description: USES[source] },
    {
      icon: CalendarCheck,
      title: `Le ${formatDate(endsAt)}`,
      description:
        'Retour à la formule gratuite, sans rien payer. Vos produits sont conservés.',
    },
  ];
  return (
    <View>
      {steps.map(
        ({ icon: Icon, title, description }: Step, index): ReactElement => (
          <View key={title} className="flex-row gap-4">
            <View className="items-center">
              <View className="size-10 items-center justify-center rounded-full bg-accent-600">
                <Icon size={20} color={COLORS.surface} />
              </View>
              {index < steps.length - 1 && (
                <View className="w-0.5 flex-1 bg-accent-100" />
              )}
            </View>
            <View
              className={`flex-1 ${index < steps.length - 1 ? 'pb-4' : ''}`}
            >
              <Text className="font-sans-bold text-base text-neutral-900">
                {title}
              </Text>
              <Text className="font-sans text-sm text-neutral-700">
                {description}
              </Text>
            </View>
          </View>
        ),
      )}
    </View>
  );
}
