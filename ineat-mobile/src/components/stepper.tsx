import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { QuantityButton } from '@/components/quantity-button';

interface StepperProps {
  label: string;
  /** À vrai quand un titre pose déjà la question. */
  isLabelHidden?: boolean;
  value: number;
  valueLabel: string;
  max: number;
  isDisabled: boolean;
  onChange: (value: number) => void;
}

/** Petit nombre, à partir de 1, réglé avec « − » et « + ». */
export function Stepper({
  label,
  isLabelHidden = false,
  value,
  valueLabel,
  max,
  isDisabled,
  onChange,
}: StepperProps): ReactElement {
  return (
    <View className="gap-1.5">
      {!isLabelHidden && (
        <Text className="font-sans-medium text-sm text-neutral-900">
          {label}
        </Text>
      )}
      <View className="flex-row items-center gap-3">
        <QuantityButton
          action="decrease"
          label={`${label} : un de moins`}
          isDisabled={isDisabled || value <= 1}
          onPress={(): void => onChange(value - 1)}
        />
        <Text
          accessibilityLiveRegion="polite"
          className="min-w-28 text-center font-sans-medium text-base text-neutral-900"
        >
          {valueLabel}
        </Text>
        <QuantityButton
          action="increase"
          label={`${label} : un de plus`}
          isDisabled={isDisabled || value >= max}
          onPress={(): void => onChange(value + 1)}
        />
      </View>
    </View>
  );
}
