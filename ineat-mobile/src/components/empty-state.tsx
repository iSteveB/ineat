import type { LucideIcon } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Bouton proposé sous le texte. */
  children?: ReactNode;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: EmptyStateProps): ReactElement {
  return (
    <View className="card items-center gap-3 px-6 py-12">
      <View className="size-14 items-center justify-center rounded-lg bg-brand-50">
        <Icon size={28} color={COLORS.brand800} />
      </View>
      <Text
        accessibilityRole="header"
        className="type-h2 text-center text-neutral-900"
      >
        {title}
      </Text>
      <Text className="text-center font-sans text-base text-neutral-700">
        {description}
      </Text>
      {children}
    </View>
  );
}
