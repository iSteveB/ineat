import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

/** Trajet du curseur, en points. */
const THUMB_TRAVEL = 20;

interface SwitchRowProps {
  icon: LucideIcon;
  title: string;
  description: string;
  isOn: boolean;
  isFirst?: boolean;
  isDisabled?: boolean;
  onChange?: (isOn: boolean) => void;
}

/** Un réglage à activer ou à couper : toute la ligne se touche. */
export function SwitchRow({
  icon: Icon,
  title,
  description,
  isOn,
  isFirst = false,
  isDisabled = false,
  onChange,
}: SwitchRowProps): ReactElement {
  const [position] = useState<Animated.Value>(
    (): Animated.Value => new Animated.Value(isOn ? THUMB_TRAVEL : 0),
  );

  useEffect((): void => {
    Animated.timing(position, {
      toValue: isOn ? THUMB_TRAVEL : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [isOn, position]);

  return (
    <Pressable
      accessible
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={(): void => onChange?.(!isOn)}
      className={`flex-row items-center gap-3 bg-surface py-4 active:opacity-60 ${
        isFirst ? '' : 'border-t border-neutral-100'
      }`}
    >
      <View className="mt-0.5 self-start">
        <Icon size={20} color={COLORS.accent700} />
      </View>
      <View className="flex-1">
        <Text className="font-sans-medium text-base text-neutral-900">
          {title}
        </Text>
        <Text className="font-sans text-sm text-neutral-600">
          {description}
        </Text>
      </View>
      <View
        className={`h-6 w-11 rounded-full p-0.5 ${
          isOn ? 'bg-accent-600' : 'bg-neutral-400'
        } ${isDisabled ? 'opacity-50' : ''}`}
      >
        <Animated.View style={{ transform: [{ translateX: position }] }}>
          <View className="size-5 rounded-full bg-surface shadow-sm" />
        </Animated.View>
      </View>
    </Pressable>
  );
}
