import { allowCodeRequest } from './auth-code-limit';

const MINUTE = 60_000;
const PATH = '/email-otp/request-password-reset';

describe('allowCodeRequest', () => {
  const rows = new Map<string, string>();
  const prisma = {
    verification: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const value = rows.get(where.id);
        return value === undefined ? null : { value };
      },
      upsert: async ({ create }: { create: { id: string; value: string } }) => {
        rows.set(create.id, create.value);
      },
    },
  } as unknown as Parameters<typeof allowCodeRequest>[0];
  const allow = (email: string, now: number): Promise<boolean> =>
    allowCodeRequest(prisma, PATH, email, now);

  beforeEach(() => rows.clear());

  it('accepte une demande par minute et par adresse', async () => {
    const now = 1_000 * MINUTE;
    await expect(allow('a@exemple.fr', now)).resolves.toBe(true);
    await expect(allow('a@exemple.fr', now + 59_000)).resolves.toBe(false);
    await expect(allow('b@exemple.fr', now + 59_000)).resolves.toBe(true);
    await expect(allow('a@exemple.fr', now + MINUTE)).resolves.toBe(true);
  });

  it('accepte cinq demandes par heure', async () => {
    const now = 1_000 * MINUTE;
    for (let sent = 0; sent < 5; sent++) {
      await expect(allow('a@exemple.fr', now + sent * MINUTE)).resolves.toBe(
        true,
      );
    }
    await expect(allow('a@exemple.fr', now + 10 * MINUTE)).resolves.toBe(false);
    await expect(allow('a@exemple.fr', now + 61 * MINUTE)).resolves.toBe(true);
  });
});
