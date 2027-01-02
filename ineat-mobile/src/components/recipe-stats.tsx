import Clock from 'lucide-react-native/icons/clock';
import Gauge from 'lucide-react-native/icons/gauge';
import Users from 'lucide-react-native/icons/users';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';
import { DIFFICULTY_LABELS } from '@/lib/recipes';
import type { GeneratedRecipe } from '@/lib/recipes';

function Stat({
  icon: Icon,
  label,
}: {
  icon: LucideIcon;
  label: string;
}): ReactElement {
  return (
    <View className="flex-row items-center gap-1">
      <Icon size={16} color={COLORS.neutral700} />
      <Text className="font-sans text-sm text-neutral-700">{label}</Text>
    </View>
  );
}

/** Durée totale, nombre de personnes et difficulté. */
export function RecipeStats({
  minutes,
  servings,
  difficulty,
}: {
  minutes: number;
  servings: number;
  difficulty: GeneratedRecipe['difficulty'];
}): ReactElement {
  return (
    <View className="flex-row flex-wrap gap-x-4 gap-y-1">
      <Stat icon={Clock} label={`${minutes} min`} />
      <Stat icon={Users} label={`${servings} pers.`} />
      <Stat icon={Gauge} label={DIFFICULTY_LABELS[difficulty]} />
    </View>
  );
}
