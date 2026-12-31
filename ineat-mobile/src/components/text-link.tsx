import type { ReactElement } from 'react';
import { Pressable, Text } from 'react-native';

interface TextLinkProps {
  label: string;
  onPress: () => void;
  isDisabled?: boolean;
}

export function TextLink({
  label,
  onPress,
  isDisabled = false,
}: TextLinkProps): ReactElement {
  return (
    <Pressable
      accessibilityRole="link"
      disabled={isDisabled}
      hitSlop={12}
      onPress={onPress}
      className="active:opacity-60 disabled:opacity-50"
    >
      <Text className="font-sans-medium text-sm text-accent-700">{label}</Text>
    </Pressable>
  );
}
