import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

interface ScoreBadgeProps {
  type: 'eco' | 'nova';
  score: string | null | undefined;
}

/** Lettre foncée sur les fonds clairs, pour rester lisible. */
const STYLES: ReadonlyMap<
  string,
  { value: string; container: string; text: string }
> = new Map([
  ['A', { value: 'A', container: 'bg-nutri-a', text: 'text-surface' }],
  ['B', { value: 'B', container: 'bg-nutri-b', text: 'text-neutral-900' }],
  ['C', { value: 'C', container: 'bg-nutri-c', text: 'text-neutral-900' }],
  ['D', { value: 'D', container: 'bg-nutri-d', text: 'text-neutral-900' }],
  ['E', { value: 'E', container: 'bg-nutri-e', text: 'text-surface' }],
  ['GROUP_1', { value: '1', container: 'bg-nutri-a', text: 'text-surface' }],
  [
    'GROUP_2',
    { value: '2', container: 'bg-nutri-b', text: 'text-neutral-900' },
  ],
  [
    'GROUP_3',
    { value: '3', container: 'bg-nutri-d', text: 'text-neutral-900' },
  ],
  ['GROUP_4', { value: '4', container: 'bg-nutri-e', text: 'text-surface' }],
]);

const UNKNOWN = {
  value: '?',
  container: 'border-2 border-neutral-300 bg-neutral-100',
  text: 'text-neutral-700',
};

/** Note ECO (A à E) ou NOVA (1 à 4), dans une pastille de couleur. */
export function ScoreBadge({ type, score }: ScoreBadgeProps): ReactElement {
  const label: string = type === 'eco' ? 'ECO' : 'NOVA';
  const { value, container, text } = STYLES.get(score ?? '') ?? UNKNOWN;

  return (
    <View
      accessibilityLabel={`${label}-Score ${value === '?' ? 'inconnu' : value}`}
      accessibilityRole="image"
      className="items-center"
    >
      <Text
        allowFontScaling={false}
        className="font-sans-medium text-[8px] leading-[10px] text-neutral-600"
      >
        {label}
      </Text>
      <View
        className={`size-6 items-center justify-center rounded-lg ${container}`}
      >
        <Text
          allowFontScaling={false}
          className={`font-sans-bold text-[14px] leading-[18px] ${text}`}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}
