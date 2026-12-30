import type { ReactElement } from 'react';
import { Pressable, Text } from 'react-native';

interface ChoiceProps {
  label: string;
  isActive: boolean;
  isDisabled: boolean;
  onPress: () => void;
}

/** Une option parmi plusieurs, à placer dans un groupe « radiogroup ». */
export function Choice({
  label,
  isActive,
  isDisabled,
  onPress,
}: ChoiceProps): ReactElement {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isActive, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className={`h-11 justify-center rounded-md border px-4 ${
        isActive
          ? 'border-accent-600 bg-accent-50'
          : 'border-neutral-300 bg-surface active:bg-neutral-100'
      }`}
    >
      <Text
        className={`font-sans-medium text-sm ${
          isActive ? 'text-accent-700' : 'text-neutral-900'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
