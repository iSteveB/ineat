import Beaker from 'lucide-react-native/icons/beaker';
import Leaf from 'lucide-react-native/icons/leaf';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { ScoreBadge } from '@/components/score-badge';
import { COLORS } from '@/lib/colors';

interface ScoreRowProps {
  type: 'eco' | 'nova';
  title: string;
  detail: string;
  score: string | null | undefined;
}

/** Ligne « Environnement » ou « Transformation » d'une carte de scores. */
export function ScoreRow({
  type,
  title,
  detail,
  score,
}: ScoreRowProps): ReactElement {
  const Icon = type === 'eco' ? Leaf : Beaker;
  return (
    <View className="flex-row items-center gap-3 border-t border-neutral-200 py-3">
      <Icon size={20} color={COLORS.accent700} />
      <View className="flex-1">
        <Text className="font-sans-medium text-base text-neutral-900">
          {title}
        </Text>
        <Text className="font-sans text-sm text-neutral-600">{detail}</Text>
      </View>
      <ScoreBadge type={type} score={score} />
    </View>
  );
}
