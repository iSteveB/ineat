import ChevronRight from 'lucide-react-native/icons/chevron-right';
import type { ReactElement, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

interface WidgetCardProps {
  title: string;
  /** Phrase courte sous le titre. */
  subtitle?: string;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
}

/** Carte titrée, avec un lien optionnel à droite. */
export function WidgetCard({
  title,
  subtitle,
  action,
  children,
}: WidgetCardProps): ReactElement {
  return (
    <View className="card p-4">
      <View className="mb-3 flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text accessibilityRole="header" className="type-h2 text-neutral-900">
            {title}
          </Text>
          {subtitle !== undefined && (
            <Text className="mt-0.5 font-sans text-sm text-neutral-600">
              {subtitle}
            </Text>
          )}
        </View>
        {action !== undefined && (
          <Pressable
            accessibilityLabel={`${action.label}, ${title}`}
            accessibilityRole="link"
            hitSlop={10}
            onPress={action.onPress}
            className="flex-row items-center gap-0.5 pt-1 active:opacity-60"
          >
            <Text className="font-sans-medium text-sm text-accent-700">
              {action.label}
            </Text>
            <ChevronRight size={16} color={COLORS.accent700} />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}
