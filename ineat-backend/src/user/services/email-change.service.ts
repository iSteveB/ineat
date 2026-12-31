import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { z } from 'zod';
import { Prisma } from '../../../prisma/generated/prisma/client';
import { isEmailEnabled } from '../../config/email-enabled';
import { EmailService } from '../../email/email.service';
import { PrismaService } from '../../prisma/prisma.service';

const MINUTE_MS = 60_000;
const CODE_LIFETIME_MS = 15 * MINUTE_MS;
const RESEND_DELAY_MS = MINUTE_MS;
const SEND_WINDOW_MS = 60 * MINUTE_MS;
const MAX_SENDS_PER_WINDOW = 5;
const MAX_ATTEMPTS = 5;

const EMAIL_TAKEN =
  'Cette adresse e-mail est déjà utilisée. Choisissez-en une autre.';
const CODE_EXPIRED = 'Ce code n’est plus valable. Demandez-en un nouveau.';

const PendingChangeSchema = z.object({
  email: z.string(),
  codeHash: z.string(),
  codeExpiresAt: z.number(),
  attempts: z.number(),
  /** Envois de la dernière heure, pour ne pas inonder une boîte mail. */
  sentAt: z.array(z.number()),
});
type PendingChange = z.infer<typeof PendingChangeSchema>;

export type EmailChangeStatus = 'CODE_SENT' | 'UPDATED';

export interface EmailChangeResponse {
  success: true;
  data: { status: EmailChangeStatus; email: string };
}

/** Une seule demande par compte : la nouvelle remplace la précédente. */
const pendingId = (userId: string): string => `email-change:${userId}`;

const hashCode = (userId: string, email: string, code: string): string =>
  createHmac('sha256', process.env.BETTER_AUTH_SECRET ?? '')
    .update(`${userId}:${email}:${code}`)
    .digest('hex');

const parsePending = (value: string): PendingChange | null => {
  try {
    const parsed = PendingChangeSchema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

/**
 * Change l'adresse e-mail d'un compte, une fois prouvé que l'utilisateur
 * reçoit bien les messages de la nouvelle. Un code à saisir plutôt qu'un lien :
 * si l'adresse contient une faute, la personne qui le reçoit ne peut rien en faire.
 */
@Injectable()
export class EmailChangeService {
  private readonly logger = new Logger(EmailChangeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  async request(userId: string, email: string): Promise<EmailChangeResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, firstName: true },
    });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');
    if (user.email.toLowerCase() === email) {
      throw new BadRequestException('C’est déjà votre adresse e-mail.');
    }

    const taken = await this.prisma.user.findFirst({
      where: {
        id: { not: userId },
        email: { equals: email, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (taken) throw new BadRequestException(EMAIL_TAKEN);

    // Sans envoi d'e-mails (développement), aucune adresse n'est vérifiable.
    if (!isEmailEnabled()) {
      await this.applyChange(userId, email, false);
      return { success: true, data: { status: 'UPDATED', email } };
    }

    const now = Date.now();
    const id = pendingId(userId);
    const previous = await this.prisma.verification.findUnique({
      where: { id },
      select: { value: true },
    });
    const sentAt: number[] = (
      (previous && parsePending(previous.value)?.sentAt) ||
      []
    ).filter((date: number): boolean => now - date < SEND_WINDOW_MS);
    if (now - (sentAt.at(-1) ?? 0) < RESEND_DELAY_MS) {
      throw new HttpException(
        'Un code vient de partir. Attendez une minute avant d’en demander un autre.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (sentAt.length >= MAX_SENDS_PER_WINDOW) {
      throw new HttpException(
        'Trop de codes demandés. Réessayez dans une heure.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(1_000_000).toString().padStart(6, '0');
    const value = JSON.stringify({
      email,
      codeHash: hashCode(userId, email, code),
      codeExpiresAt: now + CODE_LIFETIME_MS,
      attempts: 0,
      sentAt: [...sentAt, now],
    } satisfies PendingChange);
    const expiresAt = new Date(now + SEND_WINDOW_MS);
    await this.prisma.verification.upsert({
      where: { id },
      create: { id, identifier: id, value, expiresAt },
      update: { value, expiresAt },
    });

    try {
      await this.emailService.sendEmailChangeCode({
        to: email,
        firstName: user.firstName,
        code,
      });
    } catch (error) {
      this.logger.warn(
        `Email change code failed for ${userId}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      throw new ServiceUnavailableException(
        'Le code n’a pas pu être envoyé. Vérifiez l’adresse et réessayez dans une minute.',
      );
    }

    return { success: true, data: { status: 'CODE_SENT', email } };
  }

  async confirm(userId: string, code: string): Promise<EmailChangeResponse> {
    const id = pendingId(userId);
    const row = await this.prisma.verification.findUnique({
      where: { id },
      select: { value: true },
    });
    const pending = row && parsePending(row.value);
    if (!pending || pending.codeExpiresAt <= Date.now()) {
      throw new BadRequestException(CODE_EXPIRED);
    }
    if (pending.attempts >= MAX_ATTEMPTS) {
      throw new BadRequestException(
        'Trop d’essais avec ce code. Demandez-en un nouveau.',
      );
    }

    // L'essai est compté avant la comparaison, et un seul à la fois : des
    // requêtes simultanées ne permettent pas d'essayer plus de codes.
    const counted = await this.prisma.verification.updateMany({
      where: { id, value: row.value },
      data: {
        value: JSON.stringify({
          ...pending,
          attempts: pending.attempts + 1,
        } satisfies PendingChange),
      },
    });
    if (counted.count === 0) {
      throw new BadRequestException('Réessayez dans un instant.');
    }

    const isValid = timingSafeEqual(
      Buffer.from(hashCode(userId, pending.email, code), 'hex'),
      Buffer.from(pending.codeHash, 'hex'),
    );
    if (!isValid) {
      throw new BadRequestException(
        'Ce code est incorrect. Vérifiez-le dans l’e-mail reçu.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, firstName: true },
    });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');

    await this.applyChange(userId, pending.email, true);
    await this.prisma.verification.deleteMany({ where: { id } });

    // L'ancienne adresse est prévenue, au cas où la demande viendrait d'un tiers.
    try {
      await this.emailService.sendEmailChanged({
        to: user.email,
        firstName: user.firstName,
        userId,
      });
    } catch (error) {
      this.logger.warn(
        `Email change notice failed for ${userId}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }

    return {
      success: true,
      data: { status: 'UPDATED', email: pending.email },
    };
  }

  private async applyChange(
    userId: string,
    email: string,
    isVerified: boolean,
  ): Promise<void> {
    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { email, ...(isVerified && { emailVerified: true }) },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException(EMAIL_TAKEN);
      }
      throw error;
    }
  }
}
