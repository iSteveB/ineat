import type { LucideIcon } from 'lucide-react-native';
import CalendarX from 'lucide-react-native/icons/calendar-x';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import Clock from 'lucide-react-native/icons/clock';
import Package from 'lucide-react-native/icons/package';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { WidgetCard } from '@/components/widget-card';
import { COLORS } from '@/lib/colors';
import { plural } from '@/lib/format';
import { formatNumber } from '@/lib/stock';
import type { StockStats } from '@/lib/stock';

interface StockStatusCardProps {
  stats: StockStats;
  onOpenStock: () => void;
}

interface StatusRow {
  icon: LucideIcon;
  container: string;
  text: string;
  color: string;
  title: string;
  detail: string;
}

const DANGER = {
  container: 'bg-danger-50',
  text: 'text-danger-700',
  color: COLORS.danger700,
};

/** Une ligne par état, du plus urgent au plus rassurant. */
const getRows = ({
  totalQuantity,
  expiryBreakdown: { critical, warning, expired },
}: StockStats): StatusRow[] => {
  const rows: StatusRow[] = [];
  if (expired > 0) {
    rows.push({
      ...DANGER,
      icon: CalendarX,
      title: `${formatNumber(expired)} ${plural(expired, 'produit expiré', 'produits expirés')}`,
      detail: 'Vérifiez l’emballage : beaucoup restent bons après une DDM.',
    });
  }
  if (critical > 0) {
    rows.push({
      ...DANGER,
      icon: TriangleAlert,
      title: `${formatNumber(critical)} ${plural(critical, 'expire', 'expirent')} sous 2 jours`,
      detail: 'À consommer rapidement.',
    });
  }
  if (rows.length === 0 && warning > 0) {
    rows.push({
      icon: Clock,
      container: 'bg-warning-50',
      text: 'text-warning-700',
      color: COLORS.warning700,
      title: `${formatNumber(warning)} ${plural(warning, 'expire', 'expirent')} bientôt`,
      detail: 'Pensez-y pour vos prochains repas.',
    });
  }
  if (rows.length > 0) return rows;
  return totalQuantity > 0
    ? [
        {
          icon: CircleCheck,
          container: 'bg-success-50',
          text: 'text-success-700',
          color: COLORS.success700,
          title: 'Tout est en ordre',
          detail: 'Tous vos produits sont encore bons.',
        },
      ]
    : [
        {
          icon: Package,
          container: 'bg-neutral-50',
          text: 'text-neutral-700',
          color: COLORS.neutral700,
          title: 'Votre frigo attend ses premières courses',
          detail: 'Ajoutez un produit pour suivre ses dates.',
        },
      ];
};

export function StockStatusCard({
  stats,
  onOpenStock,
}: StockStatusCardProps): ReactElement {
  const { totalQuantity } = stats;

  return (
    <WidgetCard
      title="État du stock"
      subtitle={`${formatNumber(totalQuantity)} ${plural(totalQuantity, 'produit', 'produits')} en stock`}
      action={{ label: 'Stock', onPress: onOpenStock }}
    >
      <View className="gap-2">
        {getRows(stats).map(
          ({
            icon: Icon,
            container,
            text,
            color,
            title,
            detail,
          }: StatusRow): ReactElement => (
            <View
              key={title}
              className={`flex-row items-center gap-3 rounded-md p-3 ${container}`}
            >
              <Icon size={20} color={color} />
              <View className="flex-1">
                <Text className={`font-sans-medium text-base ${text}`}>
                  {title}
                </Text>
                <Text className="font-sans text-sm text-neutral-700">
                  {detail}
                </Text>
              </View>
            </View>
          ),
        )}
      </View>
    </WidgetCard>
  );
}
