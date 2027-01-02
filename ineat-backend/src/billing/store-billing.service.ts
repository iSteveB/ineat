import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'crypto';
import { z } from 'zod';
import {
  SubscriptionPlan,
  SubscriptionProvider,
  SubscriptionStatus,
} from '../../prisma/generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  isStoreProvider,
  storeCustomerSchema,
  toStoreSubscriptionState,
} from './store-subscription';
import type {
  StoreCustomer,
  StoreSubscriptionState,
} from './store-subscription';

const API_URL = 'https://api.revenuecat.com/v1/subscribers';
const REQUEST_TIMEOUT_MS = 10_000;
const RECONCILE_INTERVAL_MS = 60 * 60 * 1000;
const RECONCILE_BATCH = 100;

const userIds = z.array(z.string()).nullish();
const webhookSchema = z.object({
  event: z.object({
    type: z.string(),
    app_user_id: z.string().nullish(),
    original_app_user_id: z.string().nullish(),
    aliases: userIds,
    transferred_from: userIds,
    transferred_to: userIds,
  }),
});

/**
 * Abonnements pris dans l'App Store ou Google Play, lus chez RevenueCat.
 * Les notifications ne servent que de signal : l'état est toujours relu.
 */
@Injectable()
export class StoreBillingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StoreBillingService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test' || !this.getSecretKey()) return;
    this.timer = setInterval(
      (): void => void this.reconcile(),
      RECONCILE_INTERVAL_MS,
    );
    this.timer.unref();
    setImmediate((): void => void this.reconcile());
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async handleWebhook(
    authorization: string | undefined,
    body: unknown,
  ): Promise<{ received: true }> {
    this.checkAuthorization(authorization);
    const parsed = webhookSchema.safeParse(body);
    if (!parsed.success) {
      this.logger.warn('Store webhook ignored: unexpected format');
      return { received: true };
    }

    const { event } = parsed.data;
    const ids: string[] = [
      event.app_user_id,
      event.original_app_user_id,
      ...(event.aliases ?? []),
      ...(event.transferred_from ?? []),
      ...(event.transferred_to ?? []),
    ].filter((id): id is string => Boolean(id));
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true },
    });
    for (const { id } of users) await this.syncUser(id);
    return { received: true };
  }

  /** Relit l'abonnement du store. Répond s'il donne Premium en ce moment. */
  async syncUser(
    userId: string,
    now: Date = new Date(),
  ): Promise<{ isActive: boolean }> {
    const state: StoreSubscriptionState | null = toStoreSubscriptionState(
      await this.fetchCustomer(userId),
      now,
      this.config.get<string>('NODE_ENV') !== 'production',
    );
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        subscriptionPlan: true,
        subscriptionStatus: true,
        subscriptionProvider: true,
        currentPeriodEndsAt: true,
      },
    });
    if (!user) return { isActive: false };

    const isActive: boolean =
      state !== null && state.subscriptionStatus !== SubscriptionStatus.EXPIRED;
    const isFromStore: boolean = isStoreProvider(user.subscriptionProvider);

    if (!isActive) {
      // Un ancien achat ne retire jamais un Premium obtenu autrement.
      if (isFromStore) {
        await this.prisma.user.update({
          where: { id: userId },
          data: state ?? {
            subscriptionStatus: SubscriptionStatus.EXPIRED,
            cancelAtPeriodEnd: false,
          },
        });
      }
      return { isActive };
    }

    const isPaidWithStripe: boolean =
      user.subscriptionProvider === SubscriptionProvider.STRIPE &&
      user.subscriptionPlan === SubscriptionPlan.PREMIUM &&
      (user.subscriptionStatus === SubscriptionStatus.ACTIVE ||
        (user.subscriptionStatus === SubscriptionStatus.CANCELLED &&
          (user.currentPeriodEndsAt?.getTime() ?? 0) > now.getTime()));
    if (isPaidWithStripe) {
      this.logger.warn(`User ${userId} pays Premium on Stripe and in a store`);
      return { isActive };
    }

    await this.prisma.user.update({ where: { id: userId }, data: state! });
    return { isActive };
  }

  /** Efface le client chez RevenueCat, sans bloquer la suppression du compte. */
  async forgetUser(userId: string): Promise<void> {
    if (!this.getSecretKey()) return;
    try {
      const response = await this.request(userId, 'DELETE');
      if (!response.ok && response.status !== 404) {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      this.logger.error(
        `Store customer deletion failed for ${userId}: ${this.describe(error)}`,
      );
    }
  }

  /** Rattrape les notifications perdues une fois la période échue. */
  async reconcile(now: Date = new Date()): Promise<void> {
    try {
      const users = await this.prisma.user.findMany({
        where: {
          subscriptionProvider: {
            in: [
              SubscriptionProvider.APP_STORE,
              SubscriptionProvider.PLAY_STORE,
              SubscriptionProvider.TEST_STORE,
            ],
          },
          subscriptionStatus: { not: SubscriptionStatus.EXPIRED },
          currentPeriodEndsAt: { lt: now },
        },
        orderBy: { currentPeriodEndsAt: 'asc' },
        take: RECONCILE_BATCH,
        select: { id: true },
      });
      for (const { id } of users) await this.syncUser(id, now);
    } catch (error) {
      this.logger.error(`Store reconciliation failed: ${this.describe(error)}`);
    }
  }

  private async fetchCustomer(userId: string): Promise<StoreCustomer> {
    try {
      const response = await this.request(userId, 'GET');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return storeCustomerSchema.parse(await response.json());
    } catch (error) {
      this.logger.error(`Store customer read failed: ${this.describe(error)}`);
      throw new ServiceUnavailableException({
        code: 'STORE_BILLING_UNAVAILABLE',
        message:
          'Impossible de vérifier votre abonnement pour le moment. Réessayez dans un instant.',
      });
    }
  }

  private request(userId: string, method: 'GET' | 'DELETE'): Promise<Response> {
    const secretKey: string | undefined = this.getSecretKey();
    if (!secretKey) throw new Error('REVENUECAT_SECRET_KEY is missing');
    return fetch(`${API_URL}/${encodeURIComponent(userId)}`, {
      method,
      headers: { Authorization: `Bearer ${secretKey}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  }

  private getSecretKey(): string | undefined {
    return this.config.get<string>('REVENUECAT_SECRET_KEY') || undefined;
  }

  private checkAuthorization(authorization: string | undefined): void {
    const expected = this.config.get<string>('REVENUECAT_WEBHOOK_AUTH');
    const hash = (value: string): Buffer =>
      createHash('sha256').update(value).digest();
    if (
      !expected ||
      !authorization ||
      !timingSafeEqual(hash(authorization), hash(expected))
    ) {
      throw new UnauthorizedException('Notification refusée');
    }
  }

  private describe(error: unknown): string {
    return error instanceof Error ? error.message : 'unknown error';
  }
}
