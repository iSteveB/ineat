import type { ReactElement } from 'react';
import { Pressable, Text } from 'react-native';

interface QuantityButtonProps {
  symbol: string;
  label: string;
  isDisabled: boolean;
  onPress: () => void;
}

/** Bouton « − » ou « + » d'une quantité. */
export function QuantityButton({
  symbol,
  label,
  isDisabled,
  onPress,
}: QuantityButtonProps): ReactElement {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className="size-11 items-center justify-center rounded-md border border-neutral-300 bg-surface active:bg-neutral-100 disabled:opacity-40"
    >
      <Text className="font-sans-medium text-xl text-neutral-900">
        {symbol}
      </Text>
    </Pressable>
  );
}
