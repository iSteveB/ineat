import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import type { ReactElement } from 'react';
import { Pressable } from 'react-native';

import { COLORS } from '@/lib/colors';

interface QuantityButtonProps {
  action: 'decrease' | 'increase';
  label: string;
  isDisabled: boolean;
  onPress: () => void;
}

/** Bouton « − » ou « + » d'une quantité. */
export function QuantityButton({
  action,
  label,
  isDisabled,
  onPress,
}: QuantityButtonProps): ReactElement {
  const Icon = action === 'decrease' ? Minus : Plus;
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className="size-11 items-center justify-center rounded-md border border-neutral-300 bg-surface shadow-xs active:bg-neutral-100 disabled:opacity-40"
    >
      <Icon size={20} color={COLORS.neutral900} />
    </Pressable>
  );
}
