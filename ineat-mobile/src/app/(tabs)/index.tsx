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
import { StockItemRow } from '@/components/stock-item-row';
import { getErrorMessage } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { formatWeekday } from '@/lib/format';
import { listPendingInvoices } from '@/lib/invoice-review';
import type { PendingInvoice } from '@/lib/invoice-review';
import { getDaysLeft, listStock } from '@/lib/stock';
import type { StockItem } from '@/lib/stock';

interface HomeData {
  stock: StockItem[];
  invoices: PendingInvoice[];
  loadedAt: Date;
}

interface StatCardProps {
  value: number;
  label: string;
  className: string;
  onPress: () => void;
}

const SOON_DAYS = 7;
const MAX_LISTED = 5;

function StatCard({
  value,
  label,
  className,
  onPress,
}: StatCardProps): ReactElement {
  return (
    <Pressable
      accessibilityLabel={`${value} ${label}`}
      accessibilityRole="button"
      onPress={onPress}
      className="flex-1 items-center gap-1 rounded-lg border border-neutral-200 bg-surface px-2 py-4 active:bg-neutral-50"
    >
      <Text className={`font-sans-bold text-3xl ${className}`}>{value}</Text>
      <Text className="text-center font-sans text-sm text-neutral-600">
        {label}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: session } = authClient.useSession();
  const [data, setData] = useState<HomeData | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (): Promise<void> => {
    try {
      const [stock, invoices] = await Promise.all([
        listStock(),
        listPendingInvoices(),
      ]);
      setData({ stock, invoices, loadedAt: new Date() });
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, []);

  useFocusEffect(
    useCallback((): void => {
      void loadData();
    }, [loadData]),
  );

  const refresh = async (): Promise<void> => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  const handleSignOut = async (): Promise<void> => {
    try {
      const { error: signOutError } = await authClient.signOut();
      setError(signOutError ? 'Déconnexion impossible. Réessayez.' : null);
    } catch {
      setError('Déconnexion impossible. Réessayez.');
    }
  };

  const openStock = (): void => router.navigate('/stock');

  const renderData = ({
    stock,
    invoices,
    loadedAt,
  }: HomeData): ReactElement => {
    const daysLeft = (item: StockItem): number | null =>
      item.expiryDate ? getDaysLeft(item.expiryDate, loadedAt) : null;
    const expired: StockItem[] = stock.filter((item: StockItem): boolean => {
      const days: number | null = daysLeft(item);
      return days !== null && days < 0;
    });
    const soon: StockItem[] = stock.filter((item: StockItem): boolean => {
      const days: number | null = daysLeft(item);
      return days !== null && days >= 0 && days <= SOON_DAYS;
    });

    return (
      <>
        <View className="flex-row gap-3">
          <StatCard
            value={stock.length}
            label="en stock"
            className="text-neutral-900"
            onPress={openStock}
          />
          <StatCard
            value={soon.length}
            label="à consommer"
            className={
              soon.length > 0 ? 'text-warning-700' : 'text-neutral-900'
            }
            onPress={openStock}
          />
          <StatCard
            value={expired.length}
            label={expired.length < 2 ? 'expiré' : 'expirés'}
            className={
              expired.length > 0 ? 'text-danger-700' : 'text-neutral-900'
            }
            onPress={openStock}
          />
        </View>

        {invoices.length > 0 && <PendingInvoiceList invoices={invoices} />}

        {stock.length === 0 && invoices.length === 0 && (
          <View className="gap-3 rounded-lg border border-neutral-200 bg-surface p-4">
            <Text
              accessibilityRole="header"
              className="font-sans-bold text-xl text-neutral-900"
            >
              Votre frigo attend ses premières courses
            </Text>
            <Text className="font-sans text-base text-neutral-600">
              Récupérez vos courses, on surveille les dates pour vous.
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
        )}

        {stock.length > 0 && (
          <View className="gap-3">
            <Text
              accessibilityRole="header"
              className="px-2 font-sans-bold text-xl text-neutral-900"
            >
              À consommer bientôt
            </Text>
            {soon.length === 0 && (
              <View className="gap-1 rounded-lg bg-success-50 p-4">
                <Text className="font-sans-medium text-base text-success-700">
                  Rien n’expire cette semaine
                </Text>
                <Text className="font-sans text-sm text-neutral-700">
                  Votre frigo vous dit merci.
                </Text>
              </View>
            )}
            {soon.slice(0, MAX_LISTED).map((item: StockItem): ReactElement => (
              <StockItemRow
                key={item.id}
                item={item}
                now={loadedAt}
                onPress={(): void =>
                  router.push({
                    pathname: '/product/[id]',
                    params: { id: item.product.id },
                  })
                }
              />
            ))}
            {soon.length > MAX_LISTED && (
              <Pressable
                accessibilityRole="button"
                onPress={openStock}
                className="h-12 items-center justify-center rounded-md border border-neutral-300 bg-surface px-5 active:bg-neutral-100"
              >
                <Text className="font-sans-medium text-base text-neutral-900">
                  Voir tout mon stock
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </>
    );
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
      <View className="gap-1 px-2">
        <Text className="font-sans text-base text-neutral-600">
          {formatWeekday(data?.loadedAt ?? new Date())}
        </Text>
        <Text
          accessibilityRole="header"
          className="font-sans-bold text-3xl text-neutral-900"
        >
          {`Bonjour ${session?.user.name.trim().split(' ')[0] ?? ''}`.trim()}
        </Text>
      </View>

      {error !== null && (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="gap-3 rounded-md bg-danger-50 p-3"
        >
          <Text className="font-sans text-base text-danger-700">{error}</Text>
          {data === null && (
            <Pressable
              accessibilityRole="button"
              onPress={(): void => {
                setError(null);
                void loadData();
              }}
              className="h-11 items-center justify-center rounded-md border border-neutral-300 bg-surface active:bg-neutral-100"
            >
              <Text className="font-sans-medium text-base text-neutral-900">
                Réessayer
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {data === null && error === null && (
        <ActivityIndicator size="large" color="#1e7a4c" />
      )}
      {data !== null && renderData(data)}

      <Pressable
        accessibilityRole="button"
        onPress={handleSignOut}
        className="h-12 items-center justify-center self-center px-5"
      >
        <Text className="font-sans-medium text-base text-accent-700">
          Se déconnecter
        </Text>
      </Pressable>
    </ScrollView>
  );
}
