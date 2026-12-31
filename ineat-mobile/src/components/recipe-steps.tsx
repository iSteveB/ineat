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
          <Text className="min-w-5 font-sans-medium text-base text-neutral-500">
            {index + 1}
          </Text>
          <Text className="flex-1 font-sans text-base text-neutral-900">
            {step}
          </Text>
        </View>
      ))}
    </View>
  );
}
