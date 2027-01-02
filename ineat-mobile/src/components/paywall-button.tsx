import type { ReactElement } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { COLORS } from '@/lib/colors';

interface PaywallButtonProps {
  label: string;
  /** `null` tant que rien n'est à proposer. */
  onPress: (() => void) | null;
  isBusy?: boolean;
}

/** Le grand bouton arrondi des offres Premium. */
export function PaywallButton({
  label,
  onPress,
  isBusy = false,
}: PaywallButtonProps): ReactElement {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: isBusy, disabled: onPress === null }}
      disabled={onPress === null || isBusy}
      onPress={onPress ?? undefined}
      className="h-14 flex-row items-center justify-center gap-2 rounded-full bg-accent-600 shadow-md active:bg-accent-800 disabled:opacity-50"
    >
      {isBusy && <ActivityIndicator size="small" color={COLORS.surface} />}
      <Text className="font-sans-semibold text-lg text-surface">{label}</Text>
    </Pressable>
  );
}
