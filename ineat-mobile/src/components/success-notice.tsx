import CircleCheck from 'lucide-react-native/icons/circle-check';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

interface SuccessNoticeProps {
  title: string;
  description: string;
}

/** Confirme une action réussie, là où elle vient d'avoir lieu. */
export function SuccessNotice({
  title,
  description,
}: SuccessNoticeProps): ReactElement {
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-3 rounded-md bg-success-50 p-4"
    >
      <CircleCheck size={24} color={COLORS.success700} />
      <View className="flex-1">
        <Text className="font-sans-medium text-base text-success-700">
          {title}
        </Text>
        <Text className="font-sans text-sm text-neutral-700">
          {description}
        </Text>
      </View>
    </View>
  );
}
