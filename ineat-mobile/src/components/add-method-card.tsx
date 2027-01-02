import type { LucideIcon } from 'lucide-react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Lock from 'lucide-react-native/icons/lock';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';

interface AddMethodCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  isRecommended?: boolean;
  /** Réservée à Premium, que la personne n'a pas. */
  isPremium?: boolean;
  /** Absent quand la méthode n'existe pas encore dans l'app. */
  onPress?: () => void;
}

/** Une façon d'ajouter des produits au stock. */
export function AddMethodCard({
  icon: Icon,
  title,
  description,
  isRecommended = false,
  isPremium = false,
  onPress,
}: AddMethodCardProps): ReactElement {
  const isAvailable: boolean = onPress !== undefined;
  const tag: string | null = !isAvailable
    ? 'Bientôt'
    : isRecommended
      ? 'Recommandé'
      : null;

  return (
    <Pressable
      accessibilityLabel={[title, tag, isPremium && 'Premium', description]
        .filter(Boolean)
        .join(', ')}
      accessibilityRole="button"
      accessibilityState={{ disabled: !isAvailable }}
      disabled={!isAvailable}
      onPress={onPress}
      className={`flex-row items-center gap-4 rounded-lg border p-4 shadow-sm ${
        isRecommended
          ? 'border-accent-600 bg-accent-50 active:bg-accent-100'
          : 'border-neutral-200 bg-surface active:bg-neutral-50'
      } ${isAvailable ? '' : 'opacity-60'}`}
    >
      <View
        className={`size-12 items-center justify-center rounded-md ${
          isRecommended ? 'bg-accent-600' : 'bg-accent-50'
        }`}
      >
        <Icon
          size={24}
          color={isRecommended ? COLORS.surface : COLORS.accent800}
        />
      </View>
      <View className="flex-1 items-start">
        <Text className="type-h3 text-neutral-900">{title}</Text>
        {(tag !== null || isPremium) && (
          <View className="mt-1 flex-row flex-wrap gap-2">
            {tag !== null && (
              <View
                className={`rounded-full px-2 py-0.5 ${
                  isAvailable ? 'bg-surface' : 'bg-neutral-100'
                }`}
              >
                <Text
                  className={`font-sans-semibold text-xs ${
                    isAvailable ? 'text-accent-800' : 'text-neutral-700'
                  }`}
                >
                  {tag}
                </Text>
              </View>
            )}
            {isPremium && (
              <View className="flex-row items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5">
                <Lock size={12} color={COLORS.brand800} />
                <Text className="font-sans-semibold text-xs text-brand-800">
                  Premium
                </Text>
              </View>
            )}
          </View>
        )}
        <Text className="mt-1 font-sans text-sm text-neutral-700">
          {description}
        </Text>
      </View>
      {isAvailable && <ChevronRight size={20} color={COLORS.neutral500} />}
    </Pressable>
  );
}
