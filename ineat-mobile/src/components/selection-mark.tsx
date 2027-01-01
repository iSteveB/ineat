import Check from 'lucide-react-native/icons/check';
import type { ReactElement } from 'react';
import { View } from 'react-native';

import { COLORS } from '@/lib/colors';

/** Case à cocher visuelle ; la zone touchable qui l'entoure porte le rôle. */
export function SelectionMark({
  isSelected,
}: {
  isSelected: boolean;
}): ReactElement {
  return (
    <View
      className={`size-6 items-center justify-center rounded-sm border-2 ${
        isSelected
          ? 'border-accent-600 bg-accent-600'
          : 'border-neutral-400 bg-surface'
      }`}
    >
      {isSelected && <Check size={16} strokeWidth={3} color={COLORS.surface} />}
    </View>
  );
}
