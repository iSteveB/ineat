import Bell from 'lucide-react-native/icons/bell';
import CircleDollarSign from 'lucide-react-native/icons/circle-dollar-sign';
import Mail from 'lucide-react-native/icons/mail';
import Package from 'lucide-react-native/icons/package';
import Smartphone from 'lucide-react-native/icons/smartphone';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { ErrorNotice } from '@/components/error-notice';
import { useProfile } from '@/components/profile-provider';
import { SwitchRow } from '@/components/switch-row';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '@/lib/notifications';
import type { NotificationPreferences } from '@/lib/notifications';

export default function NotificationSettingsScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const { refresh: refreshProfile } = useProfile();
  const [preferences, setPreferences] =
    useState<NotificationPreferences | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isSaving = useRef<boolean>(false);

  const load = useCallback(async (): Promise<void> => {
    try {
      setPreferences(await getNotificationPreferences());
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, []);

  useEffect((): void => {
    void load();
  }, [load]);

  const update = async (
    current: NotificationPreferences,
    changes: Partial<NotificationPreferences>,
  ): Promise<void> => {
    // Un seul enregistrement à la fois, pour toujours finir sur l'état réel.
    if (isSaving.current) return;
    isSaving.current = true;
    setError(null);
    // L'interrupteur bouge tout de suite, et revient si l'envoi échoue.
    setPreferences({ ...current, ...changes });
    try {
      setPreferences(await updateNotificationPreferences(changes));
      void refreshProfile();
    } catch (saveError) {
      setPreferences(current);
      setError(getErrorMessage(saveError));
    } finally {
      isSaving.current = false;
    }
  };

  const renderPreferences = (
    current: NotificationPreferences,
  ): ReactElement => (
    <>
      <WidgetCard title="Récapitulatifs par e-mail">
        <SwitchRow
          icon={Mail}
          title="Récapitulatif hebdomadaire"
          description="Chaque dimanche à 18 h : produits à consommer, budget et derniers ajouts."
          isOn={current.weeklyDigestEnabled}
          isFirst
          onChange={(isOn: boolean): void =>
            void update(current, { weeklyDigestEnabled: isOn })
          }
        />
        <SwitchRow
          icon={Mail}
          title="Récapitulatif quotidien"
          description="Chaque matin : produits à consommer vite et point sur le budget."
          isOn={current.dailyDigestEnabled}
          onChange={(isOn: boolean): void =>
            void update(current, { dailyDigestEnabled: isOn })
          }
        />
      </WidgetCard>

      <WidgetCard title="Canaux">
        <SwitchRow
          icon={Bell}
          title="Notifications dans l’application"
          description="Alertes accessibles depuis la cloche."
          isOn={current.inAppEnabled}
          isFirst
          onChange={(isOn: boolean): void =>
            void update(current, { inAppEnabled: isOn })
          }
        />
        <SwitchRow
          icon={Mail}
          title="E-mail"
          description="Les alertes importantes, directement dans votre boîte mail."
          isOn={current.emailEnabled}
          onChange={(isOn: boolean): void =>
            void update(current, { emailEnabled: isOn })
          }
        />
        <SwitchRow
          icon={Smartphone}
          title="Push"
          description="Bientôt disponible sur votre téléphone."
          isOn={current.pushEnabled}
          isDisabled
        />
      </WidgetCard>

      <WidgetCard title="Alertes dans l’application">
        <SwitchRow
          icon={Package}
          title="Péremption"
          description="Produits qui expirent bientôt ou ont dépassé leur date."
          isOn={current.expiry}
          isFirst
          isDisabled={!current.inAppEnabled}
          onChange={(isOn: boolean): void =>
            void update(current, { expiry: isOn })
          }
        />
        <SwitchRow
          icon={CircleDollarSign}
          title="Budget"
          description="Quand votre budget approche de sa limite ou la dépasse."
          isOn={current.budget}
          isDisabled={!current.inAppEnabled}
          onChange={(isOn: boolean): void =>
            void update(current, { budget: isOn })
          }
        />
      </WidgetCard>
    </>
  );

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <BackLink label="Retour" />
        <View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Notifications
          </Text>
          <Text className="font-sans text-base text-neutral-600">
            Choisissez les alertes que vous souhaitez recevoir.
          </Text>
        </View>
        {preferences !== null && renderPreferences(preferences)}
        {preferences === null && error === null && (
          <ActivityIndicator
            size="large"
            color={COLORS.accent600}
            className="py-16"
          />
        )}
        {preferences === null && error !== null && (
          <ErrorNotice
            message={error}
            onRetry={(): void => {
              setError(null);
              void load();
            }}
          />
        )}
      </ScrollView>
      {/* Toujours visible : l'interrupteur touché peut être en bas de page. */}
      {preferences !== null && error !== null && (
        <View
          className="border-t border-neutral-200 bg-surface px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <ErrorNotice message={error} />
        </View>
      )}
    </View>
  );
}
