import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { formatMonthYear, getCurrentMonth, shiftMonth } from '@/lib/format';

interface MonthPickerProps {
  /** Mois « AAAA-MM » affiché. */
  month: string;
  onChange: (month: string) => void;
}

/** Passe d'un mois à l'autre, sans dépasser le mois en cours. */
export function MonthPicker({
  month,
  onChange,
}: MonthPickerProps): ReactElement {
  return (
    <View className="card flex-row items-center justify-between p-1">
      <Button
        label="Afficher le mois précédent"
        icon={ChevronLeft}
        variant="ghost"
        isIconOnly
        onPress={(): void => onChange(shiftMonth(month, -1))}
      />
      <Text
        accessibilityLiveRegion="polite"
        className="shrink text-center font-sans-bold text-lg text-neutral-900"
      >
        {formatMonthYear(month)}
      </Text>
      <Button
        label="Afficher le mois suivant"
        icon={ChevronRight}
        variant="ghost"
        isIconOnly
        isDisabled={month >= getCurrentMonth()}
        onPress={(): void => onChange(shiftMonth(month, 1))}
      />
    </View>
  );
}
