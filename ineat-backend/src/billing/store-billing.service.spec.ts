import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { StoreBillingService } from './store-billing.service';

const NOW = new Date('2027-01-10T12:00:00Z');
const LATER = '2027-02-10T12:00:00Z';
const EARLIER = '2027-01-05T12:00:00Z';

const customer = (
  subscription: Record<string, unknown> = {},
  product = 'premium_monthly',
) => ({
  subscriber: {
    entitlements: { premium: { product_identifier: product } },
    subscriptions: {
      [product]: {
        store: 'app_store',
        purchase_date: '2027-01-01T12:00:00Z',
        expires_date: LATER,
        ...subscription,
      },
    },
  },
});

describe('StoreBillingService', () => {
  const originalFetch = global.fetch;
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });
  afterAll(() => {
    global.fetch = originalFetch;
  });

  const create = (
    user: Record<string, unknown> | null = { subscriptionPlan: 'FREE' },
    env: Record<string, string> = {},
  ) => {
    const config: Record<string, string> = {
      REVENUECAT_SECRET_KEY: 'sk_test',
      REVENUECAT_WEBHOOK_AUTH: 'secret',
      ...env,
    };
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(user),
        findMany: jest.fn().mockResolvedValue([{ id: 'user-1' }]),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const service = new StoreBillingService(
      prisma as unknown as PrismaService,
      { get: (key: string) => config[key] } as unknown as ConfigService,
    );
    return { service, prisma };
  };
  const answer = (body: unknown, status = 200): void => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
  };

  it('activates Premium after a store purchase', async () => {
    const { service, prisma } = create();
    answer(customer());

    await expect(service.syncUser('user-1', NOW)).resolves.toEqual({
      isActive: true,
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        subscriptionPlan: 'PREMIUM',
        subscriptionStatus: 'ACTIVE',
        subscriptionProvider: 'APP_STORE',
        billingInterval: 'MONTHLY',
        cancelAtPeriodEnd: false,
        subscriptionCancelledAt: null,
        currentPeriodStartedAt: new Date('2027-01-01T12:00:00Z'),
        currentPeriodEndsAt: new Date(LATER),
      },
    });
  });

  it.each([
    ['cancelled', { unsubscribe_detected_at: EARLIER }, 'CANCELLED', true],
    ['expired', { expires_date: EARLIER }, 'EXPIRED', false],
    ['refunded', { refunded_at: EARLIER }, 'EXPIRED', false],
    [
      'in grace period',
      { expires_date: EARLIER, grace_period_expires_date: LATER },
      'ACTIVE',
      true,
    ],
  ])(
    'reads a subscription %s',
    async (_name, subscription, subscriptionStatus, isActive) => {
      const { service, prisma } = create({ subscriptionProvider: 'APP_STORE' });
      answer(customer(subscription));

      await expect(service.syncUser('user-1', NOW)).resolves.toEqual({
        isActive,
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: expect.objectContaining({ subscriptionStatus }),
      });
    },
  );

  it('reads the yearly base plan of a Google product', async () => {
    const { service, prisma } = create();
    answer(
      customer(
        { store: 'play_store', product_plan_identifier: 'yearly' },
        'premium',
      ),
    );
    await service.syncUser('user-1', NOW);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: expect.objectContaining({
        billingInterval: 'YEARLY',
        subscriptionProvider: 'PLAY_STORE',
      }),
    });
  });

  it.each([
    ['a trial', { subscriptionPlan: 'TRIAL', subscriptionProvider: null }],
    [
      'a Stripe subscription',
      {
        subscriptionPlan: 'PREMIUM',
        subscriptionStatus: 'ACTIVE',
        subscriptionProvider: 'STRIPE',
      },
    ],
  ])('keeps %s when the store has nothing active', async (_name, user) => {
    const { service, prisma } = create(user);
    answer(customer({ expires_date: EARLIER }));
    await service.syncUser('user-1', NOW);
    answer({ subscriber: { entitlements: {}, subscriptions: {} } });
    await service.syncUser('user-1', NOW);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('keeps the Stripe subscription when both are active', async () => {
    const { service, prisma } = create({
      subscriptionPlan: 'PREMIUM',
      subscriptionStatus: 'ACTIVE',
      subscriptionProvider: 'STRIPE',
    });
    answer(customer());
    await service.syncUser('user-1', NOW);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('removes Premium once the purchase moved to another account', async () => {
    const { service, prisma } = create({ subscriptionProvider: 'APP_STORE' });
    answer({ subscriber: { entitlements: {}, subscriptions: {} } });
    await service.syncUser('user-1', NOW);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { subscriptionStatus: 'EXPIRED', cancelAtPeriodEnd: false },
    });
  });

  it('refuses simulated purchases in production only', async () => {
    const production = create(undefined, { NODE_ENV: 'production' });
    answer(customer({ store: 'test_store' }));
    await expect(production.service.syncUser('user-1', NOW)).resolves.toEqual({
      isActive: false,
    });
    expect(production.prisma.user.update).not.toHaveBeenCalled();

    answer(customer({ store: 'test_store' }));
    await expect(create().service.syncUser('user-1', NOW)).resolves.toEqual({
      isActive: true,
    });
  });

  it('leaves the subscription untouched when RevenueCat fails', async () => {
    const { service, prisma } = create({ subscriptionProvider: 'APP_STORE' });
    answer({}, 500);
    await expect(service.syncUser('user-1', NOW)).rejects.toThrow(
      'Impossible de vérifier',
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it.each([undefined, 'wrong'])(
    'refuses a webhook with authorization %s',
    async (authorization) => {
      const { service } = create();
      await expect(service.handleWebhook(authorization, {})).rejects.toThrow(
        'Notification refusée',
      );
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('refuses every webhook when no secret is configured', async () => {
    const { service } = create(undefined, { REVENUECAT_WEBHOOK_AUTH: '' });
    await expect(service.handleWebhook('', {})).rejects.toThrow(
      'Notification refusée',
    );
  });

  it('reads again both accounts of a transfer', async () => {
    const { service, prisma } = create();
    prisma.user.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify(customer()))),
    );
    await service.handleWebhook('secret', {
      event: {
        type: 'TRANSFER',
        transferred_from: ['a'],
        transferred_to: ['b'],
      },
    });
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['a', 'b'] } },
      select: { id: true },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
