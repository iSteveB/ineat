import type { LucideIcon } from 'lucide-react-native';
import Sparkles from 'lucide-react-native/icons/sparkles';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { COLORS } from '@/lib/colors';
import { formatFullDate } from '@/lib/format';
import type { Profile } from '@/lib/profile';
import { canStartTrial, getSubscriptionState } from '@/lib/subscription';

type NoticeTone = 'accent' | 'success' | 'warning';

const TONES: Record<
  NoticeTone,
  { container: string; text: string; color: string; icon: LucideIcon }
> = {
  accent: {
    container: 'bg-accent-50',
    text: 'text-accent-800',
    color: COLORS.accent800,
    icon: Sparkles,
  },
  success: {
    container: 'bg-success-50',
    text: 'text-success-700',
    color: COLORS.success700,
    icon: Sparkles,
  },
  warning: {
    container: 'bg-warning-50',
    text: 'text-warning-700',
    color: COLORS.warning700,
    icon: TriangleAlert,
  },
};

const getNotice = (
  profile: Profile,
): { tone: NoticeTone; message: string } | null => {
  const { trialEndsAt, currentPeriodEndsAt } = profile;
  switch (getSubscriptionState(profile)) {
    case 'TRIAL':
      return {
        tone: 'success',
        message: trialEndsAt
          ? `Essai en cours : vous profitez de Premium jusqu’au ${formatFullDate(trialEndsAt)}.`
          : 'Essai en cours : vous profitez de Premium.',
      };
    case 'TRIAL_ENDED':
      return {
        tone: 'warning',
        message:
          'Votre essai Premium est terminé. Vos données sont conservées.',
      };
    case 'PREMIUM_ENDING':
      return {
        tone: 'warning',
        message: currentPeriodEndsAt
          ? `Votre abonnement est résilié. Premium reste actif jusqu’au ${formatFullDate(currentPeriodEndsAt)}.`
          : 'Votre abonnement est résilié. Premium reste actif jusqu’à la fin de la période payée.',
      };
    case 'PREMIUM_ENDED':
      return {
        tone: 'warning',
        message:
          'Votre abonnement Premium n’est plus actif. Vos données sont conservées.',
      };
    case 'PREMIUM':
      return null;
    case 'FREE':
      return canStartTrial(profile)
        ? {
            tone: 'accent',
            message:
              'Essayez Premium gratuitement pendant 3 jours, sans carte bancaire.',
          }
        : null;
  }
};

/** Ce qu'il faut savoir sur la formule en cours, si elle appelle un mot. */
export function PlanNotice({
  profile,
}: {
  profile: Profile;
}): ReactElement | null {
  const notice = getNotice(profile);
  if (notice === null) return null;

  const { container, text, color, icon: Icon } = TONES[notice.tone];
  return (
    <View
      accessibilityLiveRegion="polite"
      className={`flex-row gap-3 rounded-md p-4 ${container}`}
    >
      <Icon size={20} color={color} />
      <Text className={`flex-1 font-sans-medium text-sm ${text}`}>
        {notice.message}
      </Text>
    </View>
  );
}
