import Check from 'lucide-react-native/icons/check';
import Info from 'lucide-react-native/icons/info';
import Sparkles from 'lucide-react-native/icons/sparkles';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { QuantityButton } from '@/components/quantity-button';
import { WidgetCard } from '@/components/widget-card';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import type { Profile } from '@/lib/profile';
import {
  formatServings,
  MAX_EXTRA_INGREDIENTS,
  MAX_SERVINGS,
  MIN_STOCK,
  RECIPE_TYPE_LABELS,
} from '@/lib/recipes';
import type { RecipeMode, RecipeRequest, RecipeType } from '@/lib/recipes';

interface RecipeGeneratorProps {
  profile: Profile;
  /** `null` si le stock n'a pas pu être lu : le backend vérifie de son côté. */
  stockCount: number | null;
  isGenerating: boolean;
  onGenerate: (request: RecipeRequest) => void;
}

interface StepperProps {
  label: string;
  value: number;
  valueLabel: string;
  max: number;
  isDisabled: boolean;
  onChange: (value: number) => void;
}

const TYPES: RecipeType[] = ['STARTER', 'MAIN', 'DESSERT'];

const MODES: { id: RecipeMode; label: string; hint: string }[] = [
  {
    id: 'STRICT',
    label: 'Mon stock seulement',
    hint: 'Limité à votre stock actuel.',
  },
  {
    id: 'FLEXIBLE',
    label: 'Avec quelques courses',
    hint: 'Votre stock + quelques achats.',
  },
];

function Stepper({
  label,
  value,
  valueLabel,
  max,
  isDisabled,
  onChange,
}: StepperProps): ReactElement {
  return (
    <View className="gap-1.5">
      <Text className="font-sans-medium text-sm text-neutral-900">{label}</Text>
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

const getBlockedReason = (
  profile: Profile,
  types: RecipeType[],
  mode: RecipeMode,
  stockCount: number | null,
): string | null => {
  const { canGenerateAiRecipes, aiRecipeGenerationRemaining } =
    profile.capabilities;
  if (!canGenerateAiRecipes) {
    return 'Les idées de recettes sont réservées à Premium.';
  }
  if (aiRecipeGenerationRemaining <= 0) {
    return 'Vous avez utilisé toutes vos recherches du jour. Revenez demain pour de nouvelles idées.';
  }
  if (types.length === 0) {
    return 'Choisissez au moins une entrée, un plat ou un dessert.';
  }
  if (stockCount === null || stockCount >= MIN_STOCK[mode]) return null;
  return mode === 'STRICT'
    ? `Il faut au moins ${MIN_STOCK.STRICT} produits dans votre stock. Ajoutez-en, ou choisissez « Avec quelques courses ».`
    : `Ajoutez au moins ${MIN_STOCK.FLEXIBLE} produits à votre stock pour trouver des idées.`;
};

/** Ce que l'utilisateur veut cuisiner, avant de demander des idées. */
export function RecipeGenerator({
  profile,
  stockCount,
  isGenerating,
  onGenerate,
}: RecipeGeneratorProps): ReactElement {
  const [types, setTypes] = useState<RecipeType[]>(['MAIN']);
  const [servings, setServings] = useState<number>(
    Math.min(MAX_SERVINGS, Math.max(1, profile.defaultServings)),
  );
  const [mode, setMode] = useState<RecipeMode>('STRICT');
  const [extraLimit, setExtraLimit] = useState<number>(3);
  const blockedReason: string | null = getBlockedReason(
    profile,
    types,
    mode,
    stockCount,
  );

  const toggleType = (type: RecipeType): void =>
    setTypes(
      types.includes(type)
        ? types.filter((other: RecipeType): boolean => other !== type)
        : [...types, type],
    );

  return (
    <WidgetCard title="Créez de nouvelles recettes">
      <View className="gap-5">
        <View className="gap-2">
          <Text className="font-sans-medium text-sm text-neutral-900">
            Que voulez-vous préparer ?
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {TYPES.map((type: RecipeType): ReactElement => {
              const isSelected: boolean = types.includes(type);
              return (
                <Pressable
                  key={type}
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: isSelected,
                    disabled: isGenerating,
                  }}
                  disabled={isGenerating}
                  hitSlop={{ top: 2, bottom: 2 }}
                  onPress={(): void => toggleType(type)}
                  className={`h-10 flex-row items-center gap-1.5 rounded-full border px-4 ${
                    isSelected
                      ? 'border-accent-600 bg-accent-600'
                      : 'border-neutral-300 bg-surface active:bg-neutral-100'
                  }`}
                >
                  {isSelected && <Check size={16} color={COLORS.surface} />}
                  <Text
                    className={`font-sans-medium text-sm ${isSelected ? 'text-surface' : 'text-neutral-700'}`}
                  >
                    {RECIPE_TYPE_LABELS[type]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Stepper
          label="Nombre de personnes"
          value={servings}
          valueLabel={formatServings(servings)}
          max={MAX_SERVINGS}
          isDisabled={isGenerating}
          onChange={setServings}
        />

        <View className="gap-1.5">
          <Text className="font-sans-medium text-sm text-neutral-900">
            Ingrédients
          </Text>
          <View accessibilityRole="radiogroup" className="flex-row gap-2">
            {MODES.map(({ id, label }): ReactElement => (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: mode === id,
                  disabled: isGenerating,
                }}
                disabled={isGenerating}
                onPress={(): void => setMode(id)}
                className={`min-h-11 flex-1 items-center justify-center rounded-md border px-2 py-2 shadow-xs ${
                  mode === id
                    ? 'border-accent-600 bg-accent-600'
                    : 'border-neutral-300 bg-surface active:bg-neutral-100'
                }`}
              >
                <Text
                  className={`text-center font-sans-medium text-sm ${mode === id ? 'text-surface' : 'text-neutral-900'}`}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text className="font-sans text-sm text-neutral-600">
            {MODES.find(({ id }): boolean => id === mode)?.hint}
          </Text>
        </View>

        {mode === 'FLEXIBLE' && (
          <Stepper
            label="Ingrédients à acheter, au maximum"
            value={extraLimit}
            valueLabel={`${extraLimit} ${plural(extraLimit, 'ingrédient', 'ingrédients')}`}
            max={MAX_EXTRA_INGREDIENTS}
            isDisabled={isGenerating}
            onChange={setExtraLimit}
          />
        )}

        <View className="gap-3 rounded-lg bg-neutral-50 p-4">
          <View className="flex-row items-center gap-2">
            <Info size={16} color={COLORS.accent700} />
            <Text className="font-sans-medium text-base text-neutral-900">
              Bon à savoir
            </Text>
          </View>
          <Text className="font-sans text-sm text-neutral-700">
            Les indispensables (sel, poivre…) sont toujours considérés comme
            disponibles.
          </Text>
          {blockedReason !== null && !isGenerating && (
            <Text
              accessibilityLiveRegion="polite"
              className="rounded-md bg-warning-50 px-3 py-2 font-sans text-sm text-warning-700"
            >
              {blockedReason}
            </Text>
          )}
          <Button
            label={isGenerating ? 'Le chef réfléchit…' : 'Trouver des idées'}
            icon={Sparkles}
            isBusy={isGenerating}
            isDisabled={blockedReason !== null}
            onPress={(): void =>
              onGenerate({
                types,
                servings,
                mode,
                ...(mode === 'FLEXIBLE'
                  ? { extraIngredientLimit: extraLimit }
                  : {}),
              })
            }
          />
        </View>
      </View>
    </WidgetCard>
  );
}
