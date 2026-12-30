import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

interface NutriScoreProps {
  score: string;
  size?: 'sm' | 'md';
}

/** Couleurs et arrondis réglementés du logo. */
const LETTERS: { letter: string; className: string }[] = [
  { letter: 'A', className: 'bg-nutri-a rounded-l-lg' },
  { letter: 'B', className: 'bg-nutri-b' },
  { letter: 'C', className: 'bg-nutri-c' },
  { letter: 'D', className: 'bg-nutri-d' },
  { letter: 'E', className: 'bg-nutri-e rounded-r-lg' },
];
const ACTIVE_COLORS: ReadonlyMap<string, string> = new Map<string, string>([
  ['A', 'bg-nutri-a'],
  ['B', 'bg-nutri-b'],
  ['C', 'bg-nutri-c'],
  ['D', 'bg-nutri-d'],
  ['E', 'bg-nutri-e'],
]);

/** Frise du Nutri-Score, avec la note mise en avant. */
export function NutriScore({
  score,
  size = 'md',
}: NutriScoreProps): ReactElement {
  const isSmall: boolean = size === 'sm';

  return (
    <View
      accessibilityLabel={`Nutri-Score ${score}`}
      accessibilityRole="image"
      className={`items-center gap-0.5 rounded-md border border-neutral-300 bg-surface ${
        isSmall ? 'px-1 pb-1 pt-0.5' : 'px-1.5 pb-1.5 pt-1'
      }`}
    >
      <Text
        allowFontScaling={false}
        className={`font-sans-bold text-neutral-600 ${
          isSmall
            ? 'text-[7px] leading-[8px] tracking-[0.35px]'
            : 'text-[9px] leading-[10px] tracking-[0.45px]'
        }`}
      >
        NUTRI-SCORE
      </Text>
      <View
        className={`flex-row items-center px-0.5 pb-0.5 ${isSmall ? 'pt-1' : 'pt-1.5'}`}
      >
        {LETTERS.map(({ letter, className }): ReactElement => {
          const isActive: boolean = letter === score;
          const boxClassName: string = isActive
            ? `z-10 rounded-[10px] border-2 border-surface shadow-sm ${ACTIVE_COLORS.get(letter) ?? ''} ${
                isSmall
                  ? '-mx-0.5 -my-1 h-6.5 w-5.5'
                  : '-mx-0.5 -my-1.5 h-8.5 w-7.5'
              }`
            : `opacity-90 ${className} ${isSmall ? 'h-4.5 w-4' : 'h-6 w-5.5'}`;
          const textClassName: string = isActive
            ? isSmall
              ? 'text-[15px] leading-[18px]'
              : 'text-[20px] leading-[24px]'
            : isSmall
              ? 'text-[11px] leading-[14px]'
              : 'text-[14px] leading-[18px]';
          return (
            <View
              key={letter}
              className={`items-center justify-center ${boxClassName}`}
            >
              <Text
                allowFontScaling={false}
                className={`font-sans-bold text-surface ${textClassName}`}
              >
                {letter}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
