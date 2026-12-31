import type { LucideIcon } from 'lucide-react-native';
import Check from 'lucide-react-native/icons/check';
import Refrigerator from 'lucide-react-native/icons/refrigerator';
import ShoppingCart from 'lucide-react-native/icons/shopping-cart';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';
import type { IngredientSource } from '@/lib/recipes';
import { formatNumber } from '@/lib/stock';

interface Ingredient {
  name: string;
  quantity?: number | null;
  unit?: string | null;
  source: IngredientSource;
}

interface IngredientBlockProps {
  title: string;
  icon: LucideIcon;
  ingredients: Ingredient[];
  isMissing: boolean;
}

const formatAmount = ({ quantity, unit }: Ingredient): string =>
  [quantity ? formatNumber(quantity) : '', unit ?? '']
    .filter(Boolean)
    .join(' ');

function IngredientBlock({
  title,
  icon: Icon,
  ingredients,
  isMissing,
}: IngredientBlockProps): ReactElement | null {
  if (ingredients.length === 0) return null;
  const color: string = isMissing ? COLORS.warning700 : COLORS.success700;
  const textClassName: string = isMissing
    ? 'text-warning-700'
    : 'text-success-700';

  return (
    <View
      className={`rounded-lg p-3 ${isMissing ? 'bg-warning-50' : 'bg-success-50'}`}
    >
      <View
        accessible
        accessibilityLabel={`${title} : ${ingredients.length}`}
        accessibilityRole="header"
        className="mb-2 flex-row items-center gap-2"
      >
        <Icon size={20} color={color} />
        <Text className={`flex-1 font-sans-bold text-base ${textClassName}`}>
          {title}
        </Text>
        <View className="rounded-full bg-surface px-2.5 py-0.5">
          <Text className={`font-sans-semibold text-sm ${textClassName}`}>
            {ingredients.length}
          </Text>
        </View>
      </View>
      <View className="rounded-md bg-surface px-3">
        {ingredients.map(
          (ingredient: Ingredient, index: number): ReactElement => (
            <View
              key={index}
              className={`flex-row items-center gap-3 py-2.5 ${
                index > 0 ? 'border-t border-neutral-200' : ''
              }`}
            >
              {isMissing ? (
                <View className="size-4 items-center justify-center">
                  <View className="size-2 rounded-full bg-warning-700" />
                </View>
              ) : (
                <Check size={16} color={color} />
              )}
              <Text className="flex-1 font-sans text-base text-neutral-900">
                {ingredient.name}
              </Text>
              <Text className="font-sans text-sm text-neutral-600">
                {formatAmount(ingredient)}
              </Text>
            </View>
          ),
        )}
      </View>
    </View>
  );
}

/** Ce qui est déjà là d'un côté, ce qu'il faut acheter de l'autre. */
export function RecipeIngredients({
  ingredients,
}: {
  ingredients: Ingredient[];
}): ReactElement {
  const getGroup = (source: IngredientSource): Ingredient[] =>
    ingredients.filter(
      (ingredient: Ingredient): boolean => ingredient.source === source,
    );
  const basics: string = getGroup('BASIC')
    .map(({ name }: Ingredient): string => name)
    .join(', ');

  return (
    <View className="gap-3">
      <IngredientBlock
        title="Dans votre stock"
        icon={Refrigerator}
        ingredients={getGroup('INVENTORY')}
        isMissing={false}
      />
      <IngredientBlock
        title="À acheter"
        icon={ShoppingCart}
        ingredients={getGroup('MISSING')}
        isMissing
      />
      {basics !== '' && (
        <Text className="font-sans text-sm text-neutral-600">
          Et les indispensables du placard : {basics}.
        </Text>
      )}
    </View>
  );
}
