import CircleAlert from 'lucide-react-native/icons/circle-alert';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { COLORS } from '@/lib/colors';

interface ErrorNoticeProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorNotice({
  message,
  onRetry,
  className = '',
}: ErrorNoticeProps): ReactElement {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={`gap-3 rounded-md bg-danger-50 p-3 ${className}`}
    >
      <View className="flex-row gap-2">
        <View className="pt-0.5">
          <CircleAlert size={16} color={COLORS.danger700} />
        </View>
        <Text className="flex-1 font-sans-medium text-sm text-danger-700">
          {message}
        </Text>
      </View>
      {onRetry !== undefined && (
        <Button
          label="Réessayer"
          variant="secondary"
          size="sm"
          onPress={onRetry}
          className="self-start"
        />
      )}
    </View>
  );
}
