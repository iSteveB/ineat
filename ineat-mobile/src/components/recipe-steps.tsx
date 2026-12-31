import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

/** Étapes numérotées d'une recette. */
export function RecipeSteps({ steps }: { steps: string[] }): ReactElement {
  return (
    <View className="gap-4">
      {steps.map((step: string, index: number): ReactElement => (
        <View
          key={index}
          accessible
          accessibilityLabel={`Étape ${index + 1} : ${step}`}
          className="flex-row gap-3"
        >
          <View className="size-7 items-center justify-center rounded-full bg-accent-600">
            <Text
              allowFontScaling={false}
              className="font-sans-semibold text-sm text-surface"
            >
              {index + 1}
            </Text>
          </View>
          <Text className="flex-1 pt-0.5 font-sans text-base text-neutral-700">
            {step}
          </Text>
        </View>
      ))}
    </View>
  );
}
