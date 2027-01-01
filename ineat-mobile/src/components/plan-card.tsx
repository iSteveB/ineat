import Check from 'lucide-react-native/icons/check';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import X from 'lucide-react-native/icons/x';
import type { ReactElement, ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { COLORS } from '@/lib/colors';

interface PlanCardProps {
  name: string;
  description: string;
  features: string[];
  limitations?: string[];
  isCurrent: boolean;
  /** Actions propres à la formule. */
  children?: ReactNode;
}

/** Une formule, avec ce qu'elle comprend et ce qu'elle ne comprend pas. */
export function PlanCard({
  name,
  description,
  features,
  limitations = [],
  isCurrent,
  children,
}: PlanCardProps): ReactElement {
  return (
    <View
      className={`gap-4 rounded-lg border p-5 shadow-sm ${
        isCurrent
          ? 'border-accent-600 bg-accent-50'
          : 'border-neutral-200 bg-surface'
      }`}
    >
      <View className="gap-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text accessibilityRole="header" className="type-h3 text-neutral-900">
            {name}
          </Text>
          {isCurrent && (
            <Badge
              label="Formule actuelle"
              variant="premium"
              icon={ShieldCheck}
            />
          )}
        </View>
        <Text className="font-sans text-sm text-neutral-600">
          {description}
        </Text>
      </View>

      <View className="gap-2.5">
        {features.map((feature: string): ReactElement => (
          <View
            key={feature}
            accessible
            accessibilityLabel={`Inclus : ${feature}`}
            className="flex-row gap-2.5"
          >
            <Check size={18} color={COLORS.success700} />
            <Text className="flex-1 font-sans text-sm text-neutral-800">
              {feature}
            </Text>
          </View>
        ))}
      </View>

      {limitations.length > 0 && (
        <View className="gap-2.5 border-t border-neutral-200 pt-4">
          {limitations.map((limitation: string): ReactElement => (
            <View key={limitation} className="flex-row gap-2.5">
              <X size={18} color={COLORS.neutral500} />
              <Text className="flex-1 font-sans text-sm text-neutral-600">
                {limitation}
              </Text>
            </View>
          ))}
        </View>
      )}

      {children}
    </View>
  );
}
