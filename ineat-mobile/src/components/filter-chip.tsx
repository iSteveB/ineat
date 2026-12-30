import type { LucideIcon } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { Pressable, Text } from 'react-native';

import { COLORS } from '@/lib/colors';

interface FilterChipProps {
  label: string;
  icon?: LucideIcon;
  isActive: boolean;
  onPress: () => void;
}

/** Puce de filtre, à placer dans un groupe « radiogroup ». */
export function FilterChip({
  label,
  icon: Icon,
  isActive,
  onPress,
}: FilterChipProps): ReactElement {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="radio"
      accessibilityState={{ checked: isActive }}
      hitSlop={{ top: 2, bottom: 2 }}
      onPress={onPress}
      className={`h-10 flex-row items-center gap-2 rounded-full border px-4 ${
        isActive
          ? 'border-accent-600 bg-accent-600'
          : 'border-neutral-300 bg-surface active:bg-neutral-100'
      }`}
    >
      {Icon !== undefined && (
        <Icon size={16} color={isActive ? COLORS.surface : COLORS.neutral700} />
      )}
      <Text
        className={`font-sans-medium text-sm ${isActive ? 'text-surface' : 'text-neutral-700'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
