import type { LucideIcon } from 'lucide-react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import type { ReactElement, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

interface ProfileRowProps {
  icon: LucideIcon;
  label: string;
  /** Lu à voix haute à la suite du libellé. */
  value: string;
  isFirst?: boolean;
  onPress?: () => void;
  /** Remplace la valeur à l'écran. */
  children?: ReactNode;
}

/** Une ligne du profil : un réglage ou un quota, avec sa valeur. */
export function ProfileRow({
  icon: Icon,
  label,
  value,
  isFirst = false,
  onPress,
  children,
}: ProfileRowProps): ReactElement {
  return (
    <Pressable
      accessible
      accessibilityLabel={`${label} : ${value}`}
      accessibilityRole={onPress === undefined ? 'text' : 'link'}
      disabled={onPress === undefined}
      onPress={onPress}
      className={`flex-row items-center gap-3 bg-surface py-3 active:opacity-60 ${
        isFirst ? '' : 'border-t border-neutral-200'
      }`}
    >
      <Icon size={20} color={COLORS.neutral500} />
      <View className="flex-1">
        <Text className="font-sans text-sm text-neutral-600">{label}</Text>
        {children ?? (
          <Text className="font-sans-medium text-base text-neutral-900">
            {value}
          </Text>
        )}
      </View>
      {onPress !== undefined && (
        <ChevronRight size={20} color={COLORS.neutral500} />
      )}
    </Pressable>
  );
}
