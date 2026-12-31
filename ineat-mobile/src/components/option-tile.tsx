import Check from 'lucide-react-native/icons/check';
import type { ReactElement } from 'react';
import { Pressable, Text } from 'react-native';

import { COLORS } from '@/lib/colors';

interface OptionTileProps {
  label: string;
  isSelected: boolean;
  isDisabled: boolean;
  onPress: () => void;
}

/** Une option à cocher, à placer sur deux colonnes. */
export function OptionTile({
  label,
  isSelected,
  isDisabled,
  onPress,
}: OptionTileProps): ReactElement {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className={`min-h-12 grow basis-[45%] flex-row items-center justify-center gap-1.5 rounded-lg border px-3 py-2 ${
        isSelected
          ? 'border-accent-600 bg-accent-50'
          : 'border-neutral-300 bg-surface active:bg-neutral-100'
      }`}
    >
      {isSelected && <Check size={16} color={COLORS.accent800} />}
      <Text
        className={`shrink text-center text-sm ${
          isSelected
            ? 'font-sans-semibold text-accent-800'
            : 'font-sans-medium text-neutral-700'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
