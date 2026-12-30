import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PendingInvoiceList } from '@/components/pending-invoice-list';
import { getErrorMessage } from '@/lib/api';
import { listPendingInvoices } from '@/lib/invoice-review';
import type { PendingInvoice } from '@/lib/invoice-review';

export default function CoursesScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [invoices, setInvoices] = useState<PendingInvoice[] | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadInvoices = useCallback(async (): Promise<void> => {
    try {
      setInvoices(await listPendingInvoices());
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, []);

  useFocusEffect(
    useCallback((): void => {
      void loadInvoices();
    }, [loadInvoices]),
  );

  const refresh = async (): Promise<void> => {
    setIsRefreshing(true);
    await loadInvoices();
    setIsRefreshing(false);
  };

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="gap-6 px-4 pb-6"
      contentContainerStyle={{ paddingTop: insets.top + 24 }}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={refresh} />
      }
    >
      <Text
        accessibilityRole="header"
        className="px-2 font-sans-bold text-3xl text-neutral-900"
      >
        Mes courses
      </Text>

      {error !== null && (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="rounded-md bg-danger-50 p-3"
        >
          <Text className="font-sans text-base text-danger-700">{error}</Text>
        </View>
      )}

      {invoices === null && error === null && (
        <ActivityIndicator size="large" color="#1e7a4c" />
      )}
      {invoices !== null && invoices.length > 0 && (
        <PendingInvoiceList invoices={invoices} />
      )}
      {invoices !== null && invoices.length === 0 && (
        <View className="gap-1 rounded-lg bg-success-50 p-4">
          <Text className="font-sans-medium text-base text-success-700">
            Toutes vos courses sont rangées
          </Text>
          <Text className="font-sans text-sm text-neutral-700">
            Vos prochaines factures apparaîtront ici.
          </Text>
        </View>
      )}

      <View className="gap-3 rounded-lg border border-neutral-200 bg-surface p-4">
        <Text
          accessibilityRole="header"
          className="font-sans-bold text-xl text-neutral-900"
        >
          Carrefour
        </Text>
        <Text className="font-sans text-base text-neutral-600">
          InEat va chercher vos nouvelles factures dans votre compte Carrefour.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={(): void => router.push('/carrefour')}
          className="h-12 items-center justify-center rounded-md bg-accent-600 px-5 active:bg-accent-800"
        >
          <Text className="font-sans-medium text-base text-surface">
            Récupérer mes courses Carrefour
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
