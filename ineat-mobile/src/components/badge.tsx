import type { LucideIcon } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

type BadgeVariant = 'default' | 'premium' | 'secondary' | 'success' | 'warning';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  icon?: LucideIcon;
}

const VARIANTS: Record<
  BadgeVariant,
  { container: string; text: string; icon: string }
> = {
  default: {
    container: 'bg-neutral-100',
    text: 'text-neutral-800',
    icon: COLORS.neutral700,
  },
  premium: {
    container: 'bg-brand-300',
    text: 'text-neutral-900',
    icon: COLORS.neutral900,
  },
  secondary: {
    container: 'bg-accent-50',
    text: 'text-accent-800',
    icon: COLORS.accent800,
  },
  success: {
    container: 'bg-success-50',
    text: 'text-success-700',
    icon: COLORS.success700,
  },
  warning: {
    container: 'bg-warning-50',
    text: 'text-warning-700',
    icon: COLORS.warning700,
  },
};

export function Badge({
  label,
  variant = 'secondary',
  icon: Icon,
}: BadgeProps): ReactElement {
  const styles = VARIANTS[variant];
  return (
    <View
      className={`flex-row items-center gap-1 rounded-full px-2.5 py-0.5 ${styles.container}`}
    >
      {Icon !== undefined && <Icon size={14} color={styles.icon} />}
      <Text className={`font-sans-semibold text-xs ${styles.text}`}>
        {label}
      </Text>
    </View>
  );
}
