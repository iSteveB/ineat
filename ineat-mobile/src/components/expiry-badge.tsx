import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import type { Expiry, ExpiryLevel } from '@/lib/stock';

const CLASS_NAMES: Record<ExpiryLevel, { container: string; text: string }> = {
  EXPIRED: { container: 'bg-danger-600', text: 'text-surface' },
  CRITICAL: { container: 'bg-danger-50', text: 'text-danger-700' },
  WARNING: { container: 'bg-warning-50', text: 'text-warning-700' },
  GOOD: { container: 'bg-success-50', text: 'text-success-700' },
  NONE: { container: 'bg-neutral-50', text: 'text-neutral-600' },
};

/** Pastille de péremption, comme « Demain » ou « Expiré ». */
export function ExpiryBadge({ expiry }: { expiry: Expiry }): ReactElement {
  const { container, text } = CLASS_NAMES[expiry.level];
  return (
    <View className={`rounded-full px-2.5 py-1 ${container}`}>
      <Text className={`font-sans-medium text-sm ${text}`}>{expiry.label}</Text>
    </View>
  );
}
