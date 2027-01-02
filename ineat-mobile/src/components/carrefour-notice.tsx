import { useRouter } from 'expo-router';
import X from 'lucide-react-native/icons/x';
import type { ReactElement } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { useCarrefour } from '@/components/carrefour-provider';
import type { CarrefourNotice as Notice } from '@/components/carrefour-provider';
import { useProfile } from '@/components/profile-provider';
import { COLORS } from '@/lib/colors';

interface NoticeContent {
  title: string;
  description: string;
  actionLabel?: string;
}

const NOTICES: Record<Notice, NoticeContent> = {
  importing: {
    title: 'Nouvelle facture Carrefour',
    description:
      'InEat prépare vos produits. Vous pouvez continuer à utiliser l’app.',
  },
  login: {
    title: 'Reconnectez-vous à Carrefour',
    description:
      'Votre session a expiré. Reconnectez-vous pour retrouver vos nouvelles factures.',
    actionLabel: 'Se reconnecter',
  },
  failed: {
    title: 'Une facture Carrefour n’a pas pu être importée',
    description: 'Relancez l’import pour réessayer.',
    actionLabel: 'Réessayer',
  },
};

/** Sur l'accueil : où en est la recherche automatique des factures. */
export function CarrefourNotice(): ReactElement | null {
  const router = useRouter();
  const { notice, hideNotice } = useCarrefour();
  const { profile } = useProfile();
  // Sans Premium, se reconnecter à Carrefour ne servirait à rien.
  if (notice === null || profile?.capabilities.canImportDrive === false) {
    return null;
  }
  const { title, description, actionLabel } = NOTICES[notice];

  return (
    <View
      accessibilityLiveRegion="polite"
      className="card flex-row items-start gap-3 p-4"
    >
      {notice === 'importing' && (
        <ActivityIndicator color={COLORS.accent600} className="pt-0.5" />
      )}
      <View className="flex-1">
        <Text className="font-sans-medium text-base text-neutral-900">
          {title}
        </Text>
        <Text className="font-sans text-sm text-neutral-600">
          {description}
        </Text>
        {actionLabel !== undefined && (
          <Button
            label={actionLabel}
            size="sm"
            onPress={(): void => router.push('/carrefour')}
            className="mt-3 self-start"
          />
        )}
      </View>
      {notice !== 'importing' && (
        <Button
          label="Masquer"
          icon={X}
          variant="ghost"
          isIconOnly
          onPress={hideNotice}
          className="-mr-2 -mt-2"
        />
      )}
    </View>
  );
}
