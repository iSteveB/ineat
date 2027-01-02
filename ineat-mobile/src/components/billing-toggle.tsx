import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { YEARLY_DISCOUNT } from '@/lib/subscription';
import type { BillingInterval } from '@/lib/subscription';

interface BillingToggleProps {
  value: BillingInterval;
  onChange: (interval: BillingInterval) => void;
}

const OPTIONS: { id: BillingInterval; label: string }[] = [
  { id: 'MONTHLY', label: 'Mensuel' },
  { id: 'YEARLY', label: 'Annuel' },
];

/** Choix entre la facturation mensuelle et annuelle. */
export function BillingToggle({
  value,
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
        return (
          <Pressable
            key={id}
            accessibilityLabel={
              id === 'YEARLY' ? `${label}, ${YEARLY_DISCOUNT}` : label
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
            {id === 'YEARLY' && (
              <View className="rounded-full bg-brand-300 px-2 py-0.5">
                <Text className="font-sans-semibold text-xs text-neutral-900">
                  {YEARLY_DISCOUNT}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
