import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { BillingInterval } from '@/lib/subscription';

interface BillingToggleProps {
  value: BillingInterval;
  /** Comme « −16 % », ou `null` si la formule annuelle n'est pas moins chère. */
  yearlyDiscount: string | null;
  onChange: (interval: BillingInterval) => void;
}

const OPTIONS: { id: BillingInterval; label: string }[] = [
  { id: 'MONTHLY', label: 'Mensuel' },
  { id: 'YEARLY', label: 'Annuel' },
];

/** Choix entre la facturation mensuelle et annuelle. */
export function BillingToggle({
  value,
  yearlyDiscount,
  onChange,
}: BillingToggleProps): ReactElement {
  return (
    <View
      accessibilityLabel="Facturation"
      accessibilityRole="radiogroup"
      className="h-13 flex-row rounded-full border border-neutral-200 bg-surface p-1"
    >
      {OPTIONS.map(({ id, label }): ReactElement => {
        const isActive: boolean = value === id;
        const discount: string | null = id === 'YEARLY' ? yearlyDiscount : null;
        return (
          <Pressable
            key={id}
            accessibilityLabel={
              discount === null ? label : `${label}, ${discount}`
            }
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            onPress={(): void => onChange(id)}
            className={`flex-1 flex-row items-center justify-center gap-2 rounded-full ${
              isActive ? 'bg-accent-700' : 'bg-surface'
            }`}
          >
            <Text
              className={`text-base ${
                isActive
                  ? 'font-sans-semibold text-surface'
                  : 'font-sans-medium text-neutral-600'
              }`}
            >
              {label}
            </Text>
            {discount !== null && (
              <View className="rounded-full bg-brand-300 px-2 py-0.5">
                <Text className="font-sans-semibold text-xs text-neutral-900">
                  {discount}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
