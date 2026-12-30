import type { LucideIcon } from 'lucide-react-native';
import CalendarX from 'lucide-react-native/icons/calendar-x';
import CircleQuestionMark from 'lucide-react-native/icons/circle-question-mark';
import Clock from 'lucide-react-native/icons/clock';
import Leaf from 'lucide-react-native/icons/leaf';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';
import type { Expiry, ExpiryLevel } from '@/lib/stock';

// La couleur ne porte jamais seule l'information : chaque état a son icône.
const STYLES: Record<
  ExpiryLevel,
  { icon: LucideIcon; container: string; text: string; color: string }
> = {
  EXPIRED: {
    icon: CalendarX,
    container: 'bg-danger-600',
    text: 'text-surface',
    color: COLORS.surface,
  },
  CRITICAL: {
    icon: TriangleAlert,
    container: 'bg-danger-50',
    text: 'text-danger-700',
    color: COLORS.danger700,
  },
  WARNING: {
    icon: Clock,
    container: 'bg-warning-50',
    text: 'text-warning-700',
    color: COLORS.warning700,
  },
  GOOD: {
    icon: Leaf,
    container: 'bg-success-50',
    text: 'text-success-700',
    color: COLORS.success700,
  },
  NONE: {
    icon: CircleQuestionMark,
    container: 'bg-neutral-100',
    text: 'text-neutral-700',
    color: COLORS.neutral700,
  },
};

/** Pastille de péremption, comme « Demain » ou « Expiré ». */
export function ExpiryBadge({ expiry }: { expiry: Expiry }): ReactElement {
  const { icon: Icon, container, text, color } = STYLES[expiry.level];
  return (
    <View
      className={`h-7 flex-row items-center gap-1.5 rounded-full pl-2 pr-2.5 ${container}`}
    >
      <Icon size={16} color={color} />
      <Text numberOfLines={1} className={`font-sans-medium text-sm ${text}`}>
        {expiry.label}
      </Text>
    </View>
  );
}
