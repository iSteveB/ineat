import type { LucideIcon } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

type StatTone = 'brand' | 'accent' | 'warning' | 'danger';

interface StatCardProps {
  icon: LucideIcon;
  value: string;
  /** Complète le chiffre comme une phrase : « 5 à consommer ». */
  label: string;
  tone?: StatTone;
  onPress: () => void;
}

const TONES: Record<StatTone, { container: string; icon: string }> = {
  brand: { container: 'bg-brand-50', icon: COLORS.brand800 },
  accent: { container: 'bg-accent-50', icon: COLORS.accent800 },
  warning: { container: 'bg-warning-50', icon: COLORS.warning700 },
  danger: { container: 'bg-danger-50', icon: COLORS.danger700 },
};

export function StatCard({
  icon: Icon,
  value,
  label,
  tone = 'brand',
  onPress,
}: StatCardProps): ReactElement {
  return (
    <Pressable
      accessibilityLabel={`${value} ${label}`}
      accessibilityRole="button"
      onPress={onPress}
      className="card flex-1 gap-1 p-3 active:bg-neutral-50"
    >
      <View
        className={`mb-2 size-10 items-center justify-center rounded-md ${TONES[tone].container}`}
      >
        <Icon size={20} color={TONES[tone].icon} />
      </View>
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        className="type-stat text-neutral-900"
      >
        {value}
      </Text>
      <Text className="font-sans text-sm text-neutral-600">{label}</Text>
    </Pressable>
  );
}
