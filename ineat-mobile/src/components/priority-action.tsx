import type { LucideIcon } from 'lucide-react-native';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

export type PriorityTone = 'warning' | 'accent' | 'info';

export interface PriorityActionProps {
  tone: PriorityTone;
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel: string;
  onPress: () => void;
}

const TONES: Record<
  PriorityTone,
  { container: string; text: string; icon: string }
> = {
  warning: {
    container: 'bg-warning-50',
    text: 'text-warning-700',
    icon: COLORS.warning700,
  },
  accent: {
    container: 'bg-accent-50',
    text: 'text-accent-800',
    icon: COLORS.accent800,
  },
  info: {
    container: 'bg-info-50',
    text: 'text-info-700',
    icon: COLORS.info700,
  },
};

/** Encart d'action prioritaire : un seul, en tête de l'accueil. */
export function PriorityAction({
  tone,
  icon: Icon,
  title,
  description,
  actionLabel,
  onPress,
}: PriorityActionProps): ReactElement {
  const styles = TONES[tone];

  return (
    <View
      className={`flex-row items-start gap-3 rounded-lg p-4 ${styles.container}`}
    >
      <View className="size-10 items-center justify-center rounded-md bg-surface">
        <Icon size={20} color={styles.icon} />
      </View>
      <View className="flex-1 items-start">
        <Text accessibilityRole="header" className="type-h3 text-neutral-900">
          {title}
        </Text>
        <Text className="mt-0.5 font-sans text-sm text-neutral-700">
          {description}
        </Text>
        <Pressable
          accessibilityRole="link"
          hitSlop={12}
          onPress={onPress}
          className="mt-2 flex-row items-center gap-1 active:opacity-60"
        >
          <Text className={`font-sans-medium text-sm underline ${styles.text}`}>
            {actionLabel}
          </Text>
          <ArrowRight size={16} color={styles.icon} />
        </Pressable>
      </View>
    </View>
  );
}
