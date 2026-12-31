import type { LucideIcon } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

interface PillProps {
  icon: LucideIcon;
  label: string;
}

/** Une information courte avec son icône, comme « 25 min ». */
export function Pill({ icon: Icon, label }: PillProps): ReactElement {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1">
      <Icon size={16} color={COLORS.neutral900} />
      <Text className="font-sans-medium text-sm text-neutral-900">{label}</Text>
    </View>
  );
}
