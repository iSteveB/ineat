import TrendingDown from 'lucide-react-native/icons/trending-down';
import TrendingUp from 'lucide-react-native/icons/trending-up';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { COLORS } from '@/lib/colors';
import { formatCurrency, formatMonth } from '@/lib/format';
import type { MonthlySpending } from '@/lib/profile';

const WIDTH = 320;
const HEIGHT = 120;
const PADDING = 8;
const GRID_COLOR = '#d5ddd8';

/** Dépenses des six derniers mois. Toucher un mois affiche son montant. */
export function SpendingChart({
  data,
}: {
  data: MonthlySpending[];
}): ReactElement | null {
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const foundIndex: number = data.findIndex(
    ({ month }: MonthlySpending): boolean => month === selectedMonth,
  );
  // Sans choix, c'est le mois en cours.
  const selectedIndex: number =
    foundIndex === -1 ? data.length - 1 : foundIndex;
  const selected: MonthlySpending | undefined = data[selectedIndex];
  if (selected === undefined) return null;

  const previous: MonthlySpending | undefined = data[selectedIndex - 1];
  const change: number | null =
    previous !== undefined && previous.total > 0
      ? Math.round(((selected.total - previous.total) / previous.total) * 100)
      : null;
  const ChangeIcon = (change ?? 0) <= 0 ? TrendingDown : TrendingUp;

  const maximum: number = Math.max(
    1,
    ...data.map(({ total }: MonthlySpending): number => total),
  );
  // Chaque point tombe au milieu de la colonne de son mois.
  const getX = (index: number): number => ((index + 0.5) * WIDTH) / data.length;
  const getY = (total: number): number =>
    HEIGHT - PADDING - (total / maximum) * (HEIGHT - 2 * PADDING);
  const path: string = data
    .map(
      ({ total }: MonthlySpending, index: number): string =>
        `${index === 0 ? 'M' : 'L'} ${getX(index)} ${getY(total)}`,
    )
    .join(' ');

  return (
    <View className="gap-3">
      <View accessibilityLiveRegion="polite">
        <Text className="font-sans text-sm text-neutral-600">
          {formatMonth(selected.month, false).replace(/^./, (letter): string =>
            letter.toUpperCase(),
          )}
        </Text>
        <Text className="type-h2 text-neutral-900">
          {formatCurrency(selected.total)}
        </Text>
        {change !== null && (
          <View className="mt-0.5 flex-row items-center gap-1">
            <ChangeIcon size={16} color={COLORS.neutral700} />
            <Text className="font-sans text-sm text-neutral-700">
              {change === 0
                ? 'Comme le mois précédent'
                : `${Math.abs(change)} % de ${change < 0 ? 'moins' : 'plus'} que le mois précédent`}
            </Text>
          </View>
        )}
      </View>

      <View>
        <View style={{ aspectRatio: WIDTH / HEIGHT }}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
            {[0, 0.5, 1].map((ratio: number): ReactElement => (
              <Line
                key={ratio}
                x1={0}
                x2={WIDTH}
                y1={getY(maximum * ratio)}
                y2={getY(maximum * ratio)}
                stroke={GRID_COLOR}
                strokeWidth={1}
              />
            ))}
            <Path
              d={path}
              fill="none"
              stroke={COLORS.accent600}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {data.map(
              (
                { month, total }: MonthlySpending,
                index: number,
              ): ReactElement => (
                <Circle
                  key={month}
                  cx={getX(index)}
                  cy={getY(total)}
                  r={index === selectedIndex ? 6 : 4}
                  fill={COLORS.accent600}
                  stroke={COLORS.surface}
                  strokeWidth={2}
                />
              ),
            )}
          </Svg>
        </View>
        <View className="flex-row">
          {data.map(
            ({ month }: MonthlySpending, index: number): ReactElement => (
              <View key={month} className="h-8 flex-1 justify-end">
                <Text
                  allowFontScaling={false}
                  className={`text-center text-sm ${
                    index === selectedIndex
                      ? 'font-sans-semibold text-neutral-900'
                      : 'font-sans text-neutral-600'
                  }`}
                >
                  {formatMonth(month, true)}
                </Text>
              </View>
            ),
          )}
        </View>
        {/* Toute la colonne se touche, pas seulement le point. */}
        <View
          accessibilityLabel="Dépenses par mois"
          accessibilityRole="radiogroup"
          className="absolute inset-0 flex-row"
        >
          {data.map(
            (
              { month, total }: MonthlySpending,
              index: number,
            ): ReactElement => (
              <Pressable
                key={month}
                accessibilityLabel={`${formatMonth(month, false)} : ${formatCurrency(total)}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: index === selectedIndex }}
                onPress={(): void => setSelectedMonth(month)}
                className="flex-1"
              />
            ),
          )}
        </View>
      </View>
    </View>
  );
}
