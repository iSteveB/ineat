import { useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';

import { INPUT_CLASS_NAME } from '@/components/form-fields';
import { QuantityButton } from '@/components/quantity-button';
import {
  formatNumber,
  formatQuantity,
  getUnitLabel,
  parseQuantity,
} from '@/lib/stock';

interface ConsumeCardProps {
  available: number;
  unitType: string;
  isBusy: boolean;
  onConsume: (quantity: number) => Promise<void>;
}

/** Retire du stock ce qui a été mangé. */
export function ConsumeCard({
  available,
  unitType,
  isBusy,
  onConsume,
}: ConsumeCardProps): ReactElement {
  const [input, setInput] = useState<string>('');
  const [count, setCount] = useState<number>(1);
  const [isConsuming, setIsConsuming] = useState<boolean>(false);
  const isCounted: boolean = getUnitLabel(unitType) === '';
  // À la pièce, le compteur s'arrête à ce qui reste, même s'il reste 0,5.
  const quantity: number | null = isCounted
    ? Math.min(count, available)
    : parseQuantity(input);
  const isTooMuch: boolean = quantity !== null && quantity > available;
  const isDisabled: boolean = isBusy || quantity === null || isTooMuch;

  const consume = async (consumed: number): Promise<void> => {
    setIsConsuming(true);
    await onConsume(consumed);
    setIsConsuming(false);
    setInput('');
    setCount(1);
  };

  return (
    <View className="gap-3 rounded-lg border border-neutral-200 bg-surface p-4">
      <Text
        accessibilityRole="header"
        className="font-sans-bold text-xl text-neutral-900"
      >
        Vous en avez mangé ?
      </Text>

      {isCounted ? (
        <View className="flex-row items-center gap-2">
          <QuantityButton
            symbol="−"
            label="Diminuer la quantité consommée"
            isDisabled={isBusy || count <= 1}
            onPress={(): void => setCount(count - 1)}
          />
          <Text
            accessibilityLabel={`Quantité consommée : ${formatNumber(quantity ?? 0)}`}
            className="min-w-10 text-center font-sans-bold text-base text-neutral-900"
          >
            {formatNumber(quantity ?? 0)}
          </Text>
          <QuantityButton
            symbol="+"
            label="Augmenter la quantité consommée"
            isDisabled={isBusy || count >= available}
            onPress={(): void => setCount(count + 1)}
          />
        </View>
      ) : (
        <TextInput
          accessibilityLabel={`Quantité consommée en ${getUnitLabel(unitType)}`}
          editable={!isBusy}
          inputMode="decimal"
          onChangeText={setInput}
          placeholder={`Quantité en ${getUnitLabel(unitType)}`}
          placeholderTextColorClassName="accent-neutral-500"
          value={input}
          className={INPUT_CLASS_NAME}
        />
      )}
      {isTooMuch && (
        <Text
          accessibilityLiveRegion="polite"
          className="font-sans text-sm text-danger-700"
        >
          {`Il vous reste ${formatQuantity(available, unitType)}.`}
        </Text>
      )}

      <View className="flex-row gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: isConsuming, disabled: isDisabled }}
          disabled={isDisabled}
          onPress={(): void => {
            if (quantity !== null) void consume(quantity);
          }}
          className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-md bg-accent-600 active:bg-accent-800 disabled:opacity-50"
        >
          {isConsuming && <ActivityIndicator color="#ffffff" />}
          <Text className="font-sans-medium text-base text-surface">
            Retirer du stock
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={isBusy}
          onPress={(): void => void consume(available)}
          className="h-12 flex-1 items-center justify-center rounded-md border border-neutral-300 bg-surface active:bg-neutral-100 disabled:opacity-50"
        >
          <Text className="font-sans-medium text-base text-neutral-900">
            J’ai tout fini
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
