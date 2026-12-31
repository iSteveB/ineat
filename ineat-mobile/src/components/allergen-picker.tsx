import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { OptionTile } from '@/components/option-tile';
import { COLORS } from '@/lib/colors';
import { ALLERGENS, toggleOption } from '@/lib/dietary';
import type { DietaryOption } from '@/lib/dietary';

interface AllergenPickerProps {
  allergens: string[];
  isDisabled: boolean;
  onChange: (allergens: string[]) => void;
}

/** Allergies et intolérances, avec le rappel de vérifier les étiquettes. */
export function AllergenPicker({
  allergens,
  isDisabled,
  onChange,
}: AllergenPickerProps): ReactElement {
  return (
    <>
      <View className="flex-row flex-wrap gap-2">
        <OptionTile
          label="Aucune"
          isSelected={allergens.length === 0}
          isDisabled={isDisabled}
          onPress={(): void => onChange([])}
        />
        {ALLERGENS.map(({ id, label }: DietaryOption): ReactElement => (
          <OptionTile
            key={id}
            label={label}
            isSelected={allergens.includes(id)}
            isDisabled={isDisabled}
            onPress={(): void => onChange(toggleOption(allergens, id))}
          />
        ))}
      </View>
      <View className="mt-4 flex-row gap-2 rounded-lg bg-warning-50 p-3">
        <View className="pt-0.5">
          <TriangleAlert size={16} color={COLORS.warning700} />
        </View>
        <Text className="flex-1 font-sans text-sm text-neutral-700">
          Les suggestions InEat ne remplacent jamais la vérification des
          ingrédients et des étiquettes.
        </Text>
      </View>
    </>
  );
}
