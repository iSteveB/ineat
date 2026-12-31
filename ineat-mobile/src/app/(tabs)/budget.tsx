import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { BudgetCard } from '@/components/budget-card';
import { ErrorNotice } from '@/components/error-notice';
import { useNavigationBarSpace } from '@/components/navigation-bar';
import { getErrorMessage } from '@/lib/api';
import { getCurrentBudget } from '@/lib/budget';
import type { BudgetStats } from '@/lib/budget';
import { COLORS } from '@/lib/colors';
import { KeyboardSpace } from '@/components/keyboard-space';

export default function BudgetScreen(): ReactElement {
  const bottomSpace: number = useNavigationBarSpace();
  // `undefined` pendant le chargement, `null` sans budget ce mois-ci.
  const [stats, setStats] = useState<BudgetStats | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const loadBudget = useCallback(async (): Promise<void> => {
    try {
      setStats(await getCurrentBudget());
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, []);

  useFocusEffect(
    useCallback((): void => {
      void loadBudget();
    }, [loadBudget]),
  );

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        className="flex-1 bg-canvas"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: bottomSpace }}
      >
        <View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Budget
          </Text>
          <Text className="font-sans text-sm text-neutral-600">
            Suivi de vos dépenses alimentaires
          </Text>
        </View>

        {error !== null && (
          <ErrorNotice
            message={error}
            onRetry={(): void => {
              setError(null);
              void loadBudget();
            }}
          />
        )}
        {stats === undefined && error === null && (
          <ActivityIndicator
            size="large"
            color={COLORS.accent600}
            className="py-16"
          />
        )}
        {stats !== undefined && (
          <>
            <BudgetCard stats={stats} now={new Date()} onCreated={loadBudget} />
            <Text className="rounded-lg bg-info-50 px-4 py-3 font-sans text-sm text-info-700">
              Le détail de vos dépenses arrive bientôt dans l’app. En attendant,
              retrouvez-le sur le site InEat.
            </Text>
          </>
        )}
      </ScrollView>
    </KeyboardSpace>
  );
}
