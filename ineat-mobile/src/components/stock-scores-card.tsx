import Lightbulb from 'lucide-react-native/icons/lightbulb';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { NutriScore } from '@/components/nutri-score';
import { ScoreRow } from '@/components/score-row';
import { WidgetCard } from '@/components/widget-card';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import { getStockScores } from '@/lib/scores';
import type { AverageScore, StockScores } from '@/lib/scores';
import type { StockItem } from '@/lib/stock';

const NUTRI_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['A', 'Excellente qualité nutritionnelle'],
  ['B', 'Bonne qualité nutritionnelle'],
  ['C', 'Qualité nutritionnelle correcte'],
  ['D', 'Qualité nutritionnelle faible'],
  ['E', 'Qualité nutritionnelle très faible'],
]);
const ECO_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['A', 'Impact environnemental très faible'],
  ['B', 'Impact environnemental faible'],
  ['C', 'Impact environnemental modéré'],
  ['D', 'Impact environnemental élevé'],
  ['E', 'Impact environnemental très élevé'],
]);
const NOVA_LABELS: ReadonlyMap<string, string> = new Map<string, string>([
  ['GROUP_1', 'Aliments non transformés'],
  ['GROUP_2', 'Ingrédients culinaires'],
  ['GROUP_3', 'Aliments transformés'],
  ['GROUP_4', 'Aliments ultra-transformés'],
]);
const GOOD_SCORES = ['A', 'B', 'GROUP_1', 'GROUP_2'];

const ADVICE: Record<keyof StockScores, string> = {
  nutri: 'des aliments plus nutritifs',
  eco: 'des produits plus respectueux de l’environnement',
  nova: 'des aliments moins transformés',
};

/** Le conseil ne porte que sur les scores connus. */
const getAdvice = (scores: StockScores): string => {
  const isWeak = (score: AverageScore | null): boolean =>
    score !== null && !GOOD_SCORES.includes(score.value);
  const suggestions: string[] = [];
  if (isWeak(scores.nutri)) suggestions.push(ADVICE.nutri);
  if (isWeak(scores.eco)) suggestions.push(ADVICE.eco);
  if (isWeak(scores.nova)) suggestions.push(ADVICE.nova);

  if (suggestions.length === 0) {
    return scores.nutri && scores.eco && scores.nova
      ? 'Bravo, vos produits sont équilibrés, responsables et peu transformés.'
      : 'Bravo, vos produits notés ont de bons scores.';
  }
  if (suggestions.length === 3) {
    return 'Pour améliorer vos scores, misez sur des produits frais, locaux et peu transformés.';
  }
  return `Vous pourriez améliorer vos scores en choisissant ${suggestions.join(' et ')}.`;
};

/** Moyenne des scores nutritionnels et environnementaux du stock. */
export function StockScoresCard({
  stock,
}: {
  stock: StockItem[];
}): ReactElement {
  const scores: StockScores = getStockScores(stock);
  const { nutri, eco, nova } = scores;

  if (nutri === null && eco === null && nova === null) {
    return (
      <WidgetCard title="Qualité de votre stock">
        <Text className="rounded-md bg-neutral-50 p-4 font-sans text-sm text-neutral-700">
          Ajoutez vos courses pour découvrir la qualité de votre stock.
        </Text>
      </WidgetCard>
    );
  }

  return (
    <WidgetCard
      title="Qualité de votre stock"
      subtitle="Moyenne des produits notés de votre stock."
    >
      {nutri !== null && (
        <View className="mb-4 flex-row items-center gap-4">
          <NutriScore score={nutri.value} />
          <View className="flex-1">
            <Text className="font-sans text-sm text-neutral-700">
              {NUTRI_LABELS.get(nutri.value)}
            </Text>
            <Text className="font-sans text-sm text-neutral-600">
              {`Sur ${nutri.count} ${plural(nutri.count, 'produit noté', 'produits notés')}.`}
            </Text>
          </View>
        </View>
      )}
      {eco !== null && (
        <ScoreRow
          type="eco"
          title="Environnement"
          detail={ECO_LABELS.get(eco.value) ?? ''}
          score={eco.value}
        />
      )}
      {nova !== null && (
        <ScoreRow
          type="nova"
          title="Transformation"
          detail={NOVA_LABELS.get(nova.value) ?? ''}
          score={nova.value}
        />
      )}
      <View className="mt-1 flex-row gap-2 rounded-md bg-accent-50 p-3">
        <View className="pt-0.5">
          <Lightbulb size={16} color={COLORS.accent800} />
        </View>
        <Text className="flex-1 font-sans text-sm text-accent-800">
          {getAdvice(scores)}
        </Text>
      </View>
    </WidgetCard>
  );
}
