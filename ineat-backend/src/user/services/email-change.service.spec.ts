import { EmailService } from '../../email/email.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailChangeService } from './email-change.service';

interface StoredRow {
  value: string;
}

describe('EmailChangeService', () => {
  let row: StoredRow | null;
  const prisma = {
    user: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    verification: {
      findUnique: jest.fn(async (): Promise<StoredRow | null> => row),
      upsert: jest.fn(
        async ({ create }: { create: StoredRow }): Promise<void> => {
          row = { value: create.value };
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: StoredRow;
          data: StoredRow;
        }): Promise<{ count: number }> => {
          if (row?.value !== where.value) return { count: 0 };
          row = { value: data.value };
          return { count: 1 };
        },
      ),
      deleteMany: jest.fn(async (): Promise<void> => {
        row = null;
      }),
    },
  };
  const email = {
    sendEmailChangeCode: jest.fn(),
    sendEmailChanged: jest.fn(),
  };
  const service = new EmailChangeService(
    prisma as unknown as PrismaService,
    email as unknown as EmailService,
  );
  const lastCode = (): string =>
    (email.sendEmailChangeCode.mock.lastCall as [{ code: string }])[0].code;
  const wrongCode = (): string =>
    lastCode() === '000000' ? '111111' : '000000';

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z') });
    process.env.EMAIL_ENABLED = 'true';
    row = null;
    prisma.user.findUnique.mockResolvedValue({
      email: 'ancienne@exemple.fr',
      firstName: 'Ada',
    });
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.update.mockResolvedValue({});
    email.sendEmailChangeCode.mockResolvedValue({ messageId: '1' });
    email.sendEmailChanged.mockResolvedValue({ messageId: '2' });
  });

  afterEach(() => {
    jest.useRealTimers();
    delete process.env.EMAIL_ENABLED;
  });

  it("garde l'ancienne adresse jusqu'au bon code, puis la prévient", async () => {
    await expect(
      service.request('u1', 'nouvelle@exemple.fr'),
    ).resolves.toMatchObject({ data: { status: 'CODE_SENT' } });
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(row?.value).not.toContain(lastCode());

    await expect(service.confirm('u1', wrongCode())).rejects.toThrow(
      'incorrect',
    );
    expect(prisma.user.update).not.toHaveBeenCalled();

    await service.confirm('u1', lastCode());
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { email: 'nouvelle@exemple.fr', emailVerified: true },
    });
    expect(email.sendEmailChanged).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'ancienne@exemple.fr' }),
    );
    await expect(service.confirm('u1', lastCode())).rejects.toThrow(
      'plus valable',
    );
  });

  it('refuse le bon code après cinq essais', async () => {
    await service.request('u1', 'nouvelle@exemple.fr');
    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(service.confirm('u1', wrongCode())).rejects.toThrow(
        'incorrect',
      );
    }
    await expect(service.confirm('u1', lastCode())).rejects.toThrow(
      'Trop d’essais',
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('ne compare qu’un seul code parmi des essais simultanés', async () => {
    await service.request('u1', 'nouvelle@exemple.fr');
    const results = await Promise.allSettled([
      service.confirm('u1', wrongCode()),
      service.confirm('u1', lastCode()),
    ]);
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(
      0,
    );
  });

  it('refuse un code de plus de quinze minutes', async () => {
    await service.request('u1', 'nouvelle@exemple.fr');
    jest.advanceTimersByTime(15 * 60_000);
    await expect(service.confirm('u1', lastCode())).rejects.toThrow(
      'plus valable',
    );
  });

  it('limite les envois à un par minute et cinq par heure', async () => {
    await service.request('u1', 'nouvelle@exemple.fr');
    await expect(service.request('u1', 'autre@exemple.fr')).rejects.toThrow(
      'Attendez une minute',
    );
    for (let sent = 1; sent < 5; sent++) {
      jest.advanceTimersByTime(60_000);
      await service.request('u1', 'nouvelle@exemple.fr');
    }
    jest.advanceTimersByTime(60_000);
    await expect(service.request('u1', 'nouvelle@exemple.fr')).rejects.toThrow(
      'dans une heure',
    );
    expect(email.sendEmailChangeCode).toHaveBeenCalledTimes(5);
  });

  it('refuse la même adresse et une adresse déjà prise', async () => {
    await expect(service.request('u1', 'ancienne@exemple.fr')).rejects.toThrow(
      'déjà votre adresse',
    );
    prisma.user.findFirst.mockResolvedValue({ id: 'u2' });
    await expect(service.request('u1', 'prise@exemple.fr')).rejects.toThrow(
      'déjà utilisée',
    );
    expect(email.sendEmailChangeCode).not.toHaveBeenCalled();
  });

  it("signale un code qui n'a pas pu partir", async () => {
    email.sendEmailChangeCode.mockRejectedValue(new Error('panne'));
    await expect(service.request('u1', 'nouvelle@exemple.fr')).rejects.toThrow(
      'n’a pas pu être envoyé',
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("change l'adresse sans la déclarer vérifiée quand les e-mails sont coupés", async () => {
    process.env.EMAIL_ENABLED = 'false';
    await expect(
      service.request('u1', 'nouvelle@exemple.fr'),
    ).resolves.toMatchObject({ data: { status: 'UPDATED' } });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { email: 'nouvelle@exemple.fr' },
    });
  });
});
