import type { LucideIcon } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { COLORS } from '@/lib/colors';

export type ButtonVariant = 'primary' | 'secondary' | 'error' | 'ghost';

interface ButtonProps {
  /** Masqué à l'écran, mais lu à voix haute, quand `isIconOnly` est vrai. */
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: ButtonVariant;
  size?: 'default' | 'sm';
  isIconOnly?: boolean;
  isDisabled?: boolean;
  isBusy?: boolean;
  /** Marges et place dans la mise en page, pas les couleurs. */
  className?: string;
}

const VARIANTS: Record<
  ButtonVariant,
  { container: string; text: string; icon: string }
> = {
  primary: {
    container: 'bg-accent-600 shadow-xs active:bg-accent-800',
    text: 'text-surface',
    icon: COLORS.surface,
  },
  secondary: {
    container:
      'border border-neutral-300 bg-surface shadow-xs active:bg-neutral-100',
    text: 'text-neutral-900',
    icon: COLORS.neutral900,
  },
  error: {
    container: 'bg-danger-600 shadow-xs active:bg-danger-700',
    text: 'text-surface',
    icon: COLORS.surface,
  },
  ghost: {
    container: 'active:bg-neutral-100',
    text: 'text-neutral-900',
    icon: COLORS.neutral900,
  },
};

export function Button({
  label,
  onPress,
  icon: Icon,
  variant = 'primary',
  size = 'default',
  isIconOnly = false,
  isDisabled = false,
  isBusy = false,
  className = '',
}: ButtonProps): ReactElement {
  const styles = VARIANTS[variant];
  const isSmall: boolean = size === 'sm';
  const sizeClassName: string = isIconOnly
    ? 'size-11'
    : isSmall
      ? 'h-9 px-3'
      : 'h-11 px-5';

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy: isBusy, disabled: isDisabled || isBusy }}
      disabled={isDisabled || isBusy}
      // Le petit bouton garde une zone de toucher de 44 px.
      hitSlop={isSmall ? 4 : undefined}
      onPress={onPress}
      className={`flex-row items-center justify-center gap-2 rounded-md disabled:opacity-50 ${sizeClassName} ${styles.container} ${className}`}
    >
      {isBusy ? (
        <ActivityIndicator size="small" color={styles.icon} />
      ) : (
        Icon !== undefined && <Icon size={20} color={styles.icon} />
      )}
      {!isIconOnly && (
        <Text
          numberOfLines={1}
          className={`font-sans-medium ${isSmall ? 'text-sm' : 'text-base'} ${styles.text}`}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
