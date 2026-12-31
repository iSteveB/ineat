import { z } from 'zod';

import { fetchApi, requestApi } from '@/lib/api';

const PAGE_SIZE = 20;

const NotificationSchema = z.object({
  id: z.string(),
  type: z.enum(['EXPIRY', 'BUDGET', 'SYSTEM']).catch('SYSTEM'),
  title: z.string(),
  message: z.string(),
  isRead: z.boolean(),
  referenceType: z.string().nullish(),
  lastOccurredAt: z.string(),
});
export type AppNotification = z.infer<typeof NotificationSchema>;

export interface NotificationPage {
  items: AppNotification[];
  nextCursor: string | null;
  unreadCount: number;
}

export const getUnreadCount = async (): Promise<number> => {
  const { data } = await fetchApi(
    z.object({ data: z.object({ count: z.number() }) }),
    '/notifications/unread-count',
  );
  return data.count;
};

export const listNotifications = async (
  cursor: string | null,
): Promise<NotificationPage> => {
  const { data, pagination, unreadCount } = await fetchApi(
    z.object({
      data: z.array(NotificationSchema),
      pagination: z.object({
        nextCursor: z.string().nullish(),
        hasNextPage: z.boolean(),
      }),
      unreadCount: z.number(),
    }),
    `/notifications?includeRead=true&limit=${PAGE_SIZE}${
      cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`
    }`,
  );
  return {
    items: data,
    nextCursor: pagination.hasNextPage ? (pagination.nextCursor ?? null) : null,
    unreadCount,
  };
};

export const markAsRead = async (notificationId: string): Promise<void> => {
  await requestApi(`/notifications/${notificationId}/read`, {
    method: 'PATCH',
  });
};

export const markAllAsRead = async (): Promise<void> => {
  await requestApi('/notifications/read-all', { method: 'PATCH' });
};

const NotificationPreferencesSchema = z.object({
  inAppEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  weeklyDigestEnabled: z.boolean(),
  dailyDigestEnabled: z.boolean(),
  expiry: z.boolean(),
  budget: z.boolean(),
});
export type NotificationPreferences = z.infer<
  typeof NotificationPreferencesSchema
>;

const PreferencesResponseSchema = z.object({
  data: NotificationPreferencesSchema,
});

export const getNotificationPreferences =
  async (): Promise<NotificationPreferences> =>
    (await fetchApi(PreferencesResponseSchema, '/notifications/preferences'))
      .data;

export const updateNotificationPreferences = async (
  changes: Partial<NotificationPreferences>,
): Promise<NotificationPreferences> =>
  (
    await fetchApi(PreferencesResponseSchema, '/notifications/preferences', {
      method: 'PATCH',
      body: JSON.stringify(changes),
    })
  ).data;
