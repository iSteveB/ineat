import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

/** Couleurs réglementées du logo Nutri-Score. */
const LETTERS: { letter: string; className: string }[] = [
  { letter: 'A', className: 'bg-[#038141]' },
  { letter: 'B', className: 'bg-[#85bb2f]' },
  { letter: 'C', className: 'bg-[#fecb02]' },
  { letter: 'D', className: 'bg-[#ee8100]' },
  { letter: 'E', className: 'bg-[#e63e11]' },
];

/** Petite frise Nutri-Score, avec la note mise en avant. */
export function NutriScore({ score }: { score: string }): ReactElement {
  return (
    <View
      accessibilityLabel={`Nutri-Score ${score}`}
      accessibilityRole="image"
      className="h-7 flex-row items-center"
    >
      {LETTERS.map(({ letter, className }): ReactElement => {
        const isActive: boolean = letter === score;
        return (
          <View
            key={letter}
            className={`items-center justify-center ${className} ${
              isActive
                ? 'z-10 -mx-0.5 h-7 w-6 rounded-md border-2 border-surface'
                : 'h-5 w-4 opacity-90'
            }`}
          >
            <Text
              allowFontScaling={false}
              className={`font-sans-bold text-surface ${isActive ? 'text-base' : 'text-xs'}`}
            >
              {letter}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
