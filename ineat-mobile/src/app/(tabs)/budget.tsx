import { useFocusEffect } from 'expo-router';
import History from 'lucide-react-native/icons/history';
import { useCallback, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';

import { BudgetEditor } from '@/components/budget-editor';
import { BudgetForm } from '@/components/budget-form';
import { BudgetOverview } from '@/components/budget-overview';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { ExpenseList } from '@/components/expense-list';
import { KeyboardSpace } from '@/components/keyboard-space';
import { MonthPicker } from '@/components/month-picker';
import { useNavigationBarSpace } from '@/components/navigation-bar';
import { getErrorMessage } from '@/lib/api';
import { getMonthBudget } from '@/lib/budget';
import type { MonthBudget } from '@/lib/budget';
import { COLORS } from '@/lib/colors';
import { getCurrentMonth } from '@/lib/format';

interface LoadedMonth {
  month: string;
  /** `null` si ce mois n'a pas de budget. */
  content: MonthBudget | null;
}

export default function BudgetScreen(): ReactElement {
  const bottomSpace: number = useNavigationBarSpace();
  const currentMonth: string = getCurrentMonth();
  // `null` suit le mois en cours, même si l'app reste ouverte à minuit.
  const [pastMonth, setPastMonth] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<LoadedMonth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const lastRequestRef = useRef<number>(0);

  const month: string = pastMonth ?? currentMonth;
  const isCurrentMonth: boolean = month === currentMonth;
  const isLoaded: boolean = loaded?.month === month;
  const content: MonthBudget | null = isLoaded
    ? (loaded?.content ?? null)
    : null;

  const loadMonth = useCallback(async (): Promise<void> => {
    // En changeant vite de mois, seule la dernière réponse compte.
    lastRequestRef.current += 1;
    const request: number = lastRequestRef.current;
    try {
      const budget: MonthBudget | null = await getMonthBudget(month);
      if (request !== lastRequestRef.current) return;
      setLoaded({ month, content: budget });
      setError(null);
    } catch (loadError) {
      if (request !== lastRequestRef.current) return;
      setError(getErrorMessage(loadError));
    }
  }, [month]);

  useFocusEffect(
    useCallback((): void => {
      void loadMonth();
    }, [loadMonth]),
  );

  const selectMonth = (selected: string): void => {
    setError(null);
    setPastMonth(selected >= currentMonth ? null : selected);
  };

  const refresh = async (): Promise<void> => {
    setIsRefreshing(true);
    await loadMonth();
    setIsRefreshing(false);
  };

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        className="flex-1 bg-canvas"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={(): void => void refresh()}
          />
        }
      >
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1">
            <Text
              accessibilityRole="header"
              className="type-h1 text-neutral-900"
            >
              Budget
            </Text>
            <Text className="font-sans text-sm text-neutral-600">
              Suivi de vos dépenses alimentaires
            </Text>
          </View>
          {isCurrentMonth && content !== null && (
            <Button
              label="Modifier"
              size="sm"
              variant="secondary"
              onPress={(): void => setIsEditing(true)}
            />
          )}
        </View>

        <MonthPicker month={month} onChange={selectMonth} />

        {!isCurrentMonth && (
          <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-lg bg-info-50 px-4 py-3">
            <View className="flex-row items-center gap-2">
              <History size={16} color={COLORS.info700} />
              <Text className="font-sans text-sm text-info-700">
                Vous consultez un mois passé.
              </Text>
            </View>
            <Button
              label="Revenir au mois en cours"
              size="sm"
              variant="secondary"
              onPress={(): void => selectMonth(currentMonth)}
            />
          </View>
        )}

        {error !== null && (
          <ErrorNotice
            message={error}
            onRetry={(): void => {
              setError(null);
              void loadMonth();
            }}
          />
        )}
        {!isLoaded && error === null && (
          <ActivityIndicator
            size="large"
            color={COLORS.accent600}
            className="py-16"
          />
        )}
        {isLoaded && content === null && (
          <BudgetForm
            key={month}
            title="Définir votre budget"
            month={month}
            onCreated={loadMonth}
          />
        )}
        {content !== null && (
          <>
            <BudgetOverview stats={content.stats} isPast={!isCurrentMonth} />
            <ExpenseList key={month} expenses={content.expenses} />
          </>
        )}
      </ScrollView>

      {isEditing && content !== null && (
        <BudgetEditor
          budget={content.budget}
          onClose={(): void => setIsEditing(false)}
          onSaved={loadMonth}
        />
      )}
    </KeyboardSpace>
  );
}
