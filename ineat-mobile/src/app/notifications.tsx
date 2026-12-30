import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import BellOff from 'lucide-react-native/icons/bell-off';
import Check from 'lucide-react-native/icons/check';
import CheckCheck from 'lucide-react-native/icons/check-check';
import CircleDollarSign from 'lucide-react-native/icons/circle-dollar-sign';
import Info from 'lucide-react-native/icons/info';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ErrorNotice } from '@/components/error-notice';
import { useProfile } from '@/components/profile-provider';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { formatDateTime, plural } from '@/lib/format';
import {
  listNotifications,
  markAllAsRead,
  markAsRead,
} from '@/lib/notifications';
import type { AppNotification, NotificationPage } from '@/lib/notifications';

const TYPES: Record<
  AppNotification['type'],
  { label: string; icon: LucideIcon; container: string; color: string }
> = {
  EXPIRY: {
    label: 'PÉREMPTION',
    icon: TriangleAlert,
    container: 'bg-warning-50',
    color: COLORS.warning700,
  },
  BUDGET: {
    label: 'BUDGET',
    icon: CircleDollarSign,
    container: 'bg-danger-50',
    color: COLORS.danger700,
  },
  SYSTEM: {
    label: 'INFORMATION',
    icon: Info,
    container: 'bg-info-50',
    color: COLORS.info700,
  },
};

const getTarget = ({ referenceType }: AppNotification): Href | null => {
  if (referenceType === 'inventory_item') return '/stock';
  return referenceType?.startsWith('budget') ? '/budget' : null;
};

export default function NotificationsScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { unreadCount, setUnreadCount } = useProfile();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadFirstPage = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const page: NotificationPage = await listNotifications(null);
      setItems(page.items);
      setNextCursor(page.nextCursor);
      setUnreadCount(page.unreadCount);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [setUnreadCount]);

  useEffect((): void => {
    void loadFirstPage();
  }, [loadFirstPage]);

  const loadMore = async (): Promise<void> => {
    if (nextCursor === null || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const page: NotificationPage = await listNotifications(nextCursor);
      setItems((current: AppNotification[] | null): AppNotification[] => [
        ...(current ?? []),
        ...page.items,
      ]);
      setNextCursor(page.nextCursor);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setIsLoadingMore(false);
    }
  };

  /** Marque une notification comme lue, ou toutes sans identifiant. */
  const read = async (id?: string): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      await (id === undefined ? markAllAsRead() : markAsRead(id));
      setItems(
        (current: AppNotification[] | null): AppNotification[] | null =>
          current?.map((item: AppNotification): AppNotification =>
            id === undefined || item.id === id
              ? { ...item, isRead: true }
              : item,
          ) ?? null,
      );
      setUnreadCount(id === undefined ? 0 : Math.max(0, unreadCount - 1));
    } catch (readError) {
      setError(getErrorMessage(readError));
    } finally {
      setIsBusy(false);
    }
  };

  const renderItem = ({ item }: { item: AppNotification }): ReactElement => {
    const { label, icon: Icon, container, color } = TYPES[item.type];
    const target: Href | null = getTarget(item);

    return (
      <View
        className={`mb-3 flex-row gap-3 rounded-lg border border-neutral-200 p-4 shadow-sm ${
          item.isRead ? 'bg-surface' : 'bg-accent-50'
        }`}
      >
        <View
          className={`size-10 items-center justify-center rounded-md ${container}`}
        >
          <Icon size={20} color={color} />
        </View>
        <View className="flex-1">
          <Text className="font-sans text-xs text-neutral-600">
            <Text className="font-sans-semibold">{label}</Text>
            {` · ${formatDateTime(item.lastOccurredAt)}`}
            {!item.isRead && (
              <Text className="font-sans-semibold text-accent-800">
                {' · Non lue'}
              </Text>
            )}
          </Text>
          <Text className="mt-1 font-sans-semibold text-base text-neutral-900">
            {item.title}
          </Text>
          <Text className="font-sans text-sm text-neutral-700">
            {item.message}
          </Text>
          {(target !== null || !item.isRead) && (
            <View className="mt-2 flex-row flex-wrap gap-2">
              {target !== null && (
                <Button
                  label="Voir"
                  variant="secondary"
                  size="sm"
                  onPress={(): void => {
                    if (!item.isRead) void read(item.id);
                    router.dismissTo(target);
                  }}
                />
              )}
              {!item.isRead && (
                <Button
                  label="Marquer comme lu"
                  icon={Check}
                  variant="ghost"
                  size="sm"
                  isDisabled={isBusy}
                  onPress={(): void => void read(item.id)}
                />
              )}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <FlatList<AppNotification>
      data={items ?? []}
      keyExtractor={({ id }: AppNotification): string => id}
      renderItem={renderItem}
      onEndReached={(): void => void loadMore()}
      className="flex-1 bg-canvas"
      contentContainerStyle={{
        padding: 16,
        paddingBottom: insets.bottom + 24,
      }}
      ListHeaderComponent={
        <View className="gap-4 pb-4">
          <BackLink label="Retour" />
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Notifications
          </Text>
          {error !== null && (
            <ErrorNotice
              message={error}
              onRetry={(): void => void loadFirstPage()}
            />
          )}
          {items !== null && items.length > 0 && (
            <View className="flex-row flex-wrap items-center justify-between gap-3">
              <Text className="font-sans-medium text-sm text-neutral-700">
                {unreadCount === 0
                  ? 'Tout est lu'
                  : `${unreadCount} non ${plural(unreadCount, 'lue', 'lues')}`}
              </Text>
              <Button
                label="Tout marquer comme lu"
                icon={CheckCheck}
                variant="secondary"
                size="sm"
                isDisabled={unreadCount === 0 || isBusy}
                onPress={(): void => void read()}
              />
            </View>
          )}
        </View>
      }
      ListEmptyComponent={
        items === null ? (
          error === null ? (
            <ActivityIndicator
              size="large"
              color={COLORS.accent600}
              className="py-16"
            />
          ) : undefined
        ) : (
          <EmptyState
            icon={BellOff}
            title="Tout est calme"
            description="On vous prévient ici dès qu’un produit approche de sa date ou que votre budget s’emballe."
          />
        )
      }
      ListFooterComponent={
        isLoadingMore ? (
          <ActivityIndicator color={COLORS.accent600} />
        ) : undefined
      }
    />
  );
}
