import { useFocusEffect, useRouter } from 'expo-router';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { SwitchRow } from '@/components/switch-row';
import { WidgetCard } from '@/components/widget-card';
import { authClient } from '@/lib/auth-client';
import { loadKnownInvoices } from '@/lib/carrefour';
import { loadWatchState, updateWatchState } from '@/lib/carrefour-watch';
import { COLORS } from '@/lib/colors';

interface LinkState {
  isLinked: boolean;
  isEnabled: boolean;
  needsLogin: boolean;
}

export default function CarrefourSettingsScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: session } = authClient.useSession();
  const userId: string | undefined = session?.user.id;
  const [link, setLink] = useState<LinkState | null>(null);

  useFocusEffect(
    useCallback((): void => {
      if (userId === undefined) return;
      const load = async (): Promise<void> => {
        const [known, state] = await Promise.all([
          loadKnownInvoices(userId),
          loadWatchState(userId),
        ]);
        setLink({
          isLinked: known !== null,
          isEnabled: state.isEnabled,
          needsLogin: state.needsLogin,
        });
      };
      void load();
    }, [userId]),
  );

  const setEnabled = (current: LinkState, isEnabled: boolean): void => {
    if (userId === undefined) return;
    setLink({ ...current, isEnabled });
    void updateWatchState(userId, { isEnabled });
  };

  const renderLink = (current: LinkState): ReactElement => (
    <WidgetCard
      title="Compte Carrefour"
      subtitle={
        !current.isLinked
          ? 'Aucun compte lié sur ce téléphone.'
          : current.needsLogin
            ? 'Reconnectez-vous pour reprendre la recherche de factures.'
            : 'Lié sur ce téléphone.'
      }
    >
      {current.isLinked && (
        <SwitchRow
          icon={RefreshCw}
          title="Recherche automatique"
          description="À l’ouverture de l’app, InEat cherche vos nouvelles factures et les importe, deux fois par jour au plus."
          isOn={current.isEnabled}
          isFirst
          onChange={(isOn: boolean): void => setEnabled(current, isOn)}
        />
      )}
      <Button
        label={
          !current.isLinked
            ? 'Lier mon compte'
            : current.needsLogin
              ? 'Se reconnecter'
              : 'Chercher maintenant'
        }
        variant="secondary"
        onPress={(): void => router.push('/carrefour')}
      />
    </WidgetCard>
  );

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="gap-4 p-4"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <BackLink label="Retour" />
      <View>
        <Text accessibilityRole="header" className="type-h1 text-neutral-900">
          Factures drive
        </Text>
        <Text className="font-sans text-base text-neutral-600">
          InEat remplit votre stock à partir de vos factures.
        </Text>
      </View>
      {link === null ? (
        <ActivityIndicator
          size="large"
          color={COLORS.accent600}
          className="py-16"
        />
      ) : (
        renderLink(link)
      )}
    </ScrollView>
  );
}
