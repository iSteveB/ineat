import { createHash } from 'crypto';
import { z } from 'zod';
import type { PrismaClient } from '../../prisma/generated/prisma/client';

const RESEND_DELAY_MS = 60_000;
const WINDOW_MS = 60 * 60_000;
const MAX_SENDS_PER_WINDOW = 5;

/** Code d'erreur d'une demande refusée, connu de l'app mobile. */
export const TOO_MANY_CODES = 'TOO_MANY_CODES';

const CodeLimitErrorSchema = z.object({
  body: z.object({ code: z.literal(TOO_MANY_CODES) }),
});

export const isCodeLimitError = (error: unknown): boolean =>
  CodeLimitErrorSchema.safeParse(error).success;

const SendDatesSchema = z.array(z.number());

const CODE_REQUEST_PATHS = [
  '/email-otp/send-verification-otp',
  '/email-otp/request-password-reset',
];

export const isCodeRequestPath = (path: string): boolean =>
  CODE_REQUEST_PATHS.includes(path);

const readDates = (value: string | undefined): number[] => {
  try {
    const dates = SendDatesSchema.safeParse(JSON.parse(value ?? '[]'));
    return dates.success ? dates.data : [];
  } catch {
    return [];
  }
};

/**
 * Compte une demande de code pour cette adresse et dit si elle est permise :
 * une par minute, cinq par heure. Chaque code n'acceptant que quelques essais,
 * cette limite empêche aussi de le deviner en en redemandant sans cesse.
 * Une adresse sans compte est limitée de la même façon, pour ne rien révéler.
 */
export const allowCodeRequest = async (
  prisma: Pick<PrismaClient, 'verification'>,
  path: string,
  email: string,
  now: number = Date.now(),
): Promise<boolean> => {
  const id = `auth-code-limit:${createHash('sha256')
    .update(`${path}:${email}`)
    .digest('hex')}`;
  const row = await prisma.verification.findUnique({
    where: { id },
    select: { value: true },
  });
  const dates = readDates(row?.value).filter(
    (date: number): boolean => now - date < WINDOW_MS,
  );
  if (
    now - (dates.at(-1) ?? 0) < RESEND_DELAY_MS ||
    dates.length >= MAX_SENDS_PER_WINDOW
  ) {
    return false;
  }

  const value = JSON.stringify([...dates, now]);
  const expiresAt = new Date(now + WINDOW_MS);
  await prisma.verification.upsert({
    where: { id },
    create: { id, identifier: id, value, expiresAt },
    update: { value, expiresAt },
  });
  return true;
};
