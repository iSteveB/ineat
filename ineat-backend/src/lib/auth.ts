import 'dotenv/config';
import { expo } from '@better-auth/expo';
import { betterAuth, type BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../prisma/generated/prisma/client';
import { hashPassword, verifyPassword } from './password';
import {
  isEmailAuthPath,
  isSignUpEmailPath,
  normalizeAuthEmail,
} from './auth-email';
import {
  allowCodeRequest,
  isCodeLimitError,
  isCodeRequestPath,
  TOO_MANY_CODES,
} from './auth-code-limit';
import { withEmailVerificationCallback } from './email-verification-url';
import { isEmailEnabled } from '../config/email-enabled';
import { getAllowedOrigins, MOBILE_APP_ORIGIN } from '../config/origins';
import {
  createRecipientReference,
  sendCodeEmail,
  sendEmailVerificationEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
} from '../email/email-sender';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

const configuredTrustedOrigins = getAllowedOrigins(
  process.env.NODE_ENV,
  process.env.FRONTEND_URL,
  process.env.CORS_ORIGIN,
);
const emailEnabled = isEmailEnabled();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const mobileAppPlugin: BetterAuthPlugin = expo();

/** Ajouté par le client Expo de better-auth, donc par l'app mobile seulement. */
const isMobileRequest = (request: Request | undefined): boolean =>
  request?.headers.has('expo-origin') ?? false;

/** L'app demande un code à saisir : un lien ouvrirait le site, hors de l'app. */
const codePlugin: BetterAuthPlugin = emailOTP({
  otpLength: 6,
  expiresIn: 15 * 60,
  allowedAttempts: 5,
  storeOTP: 'encrypted',
  disableSignUp: true,
  sendVerificationOTP: async ({ email, otp, type }): Promise<void> => {
    if (type === 'email-verification' && !emailEnabled) return;
    if (type !== 'email-verification' && type !== 'forget-password') return;
    const user = await prisma.user.findUnique({
      where: { email },
      select: { firstName: true, emailVerified: true },
    });
    // Une adresse déjà confirmée se connecte avec son mot de passe.
    if (type === 'email-verification' && user?.emailVerified) return;
    await sendCodeEmail({
      to: email,
      firstName: user?.firstName,
      code: otp,
      purpose:
        type === 'forget-password' ? 'password_reset' : 'email_verification',
    });
  },
});

// Le type complet du plugin ne peut pas être nommé dans les déclarations.
interface CodeApi {
  sendVerificationOTP: (input: {
    body: { email: string; type: 'email-verification' };
  }) => Promise<unknown>;
}

/**
 * Se connecter juste après l'inscription redemande un code. Si l'un vient déjà
 * de partir, il reste valable : ce refus est normal, pas une erreur à signaler.
 */
const sendMobileVerificationCode = async (email: string): Promise<void> => {
  try {
    await (auth.api as unknown as CodeApi).sendVerificationOTP({
      body: { email, type: 'email-verification' },
    });
  } catch (error) {
    if (!isCodeLimitError(error)) throw error;
  }
};

export const auth = betterAuth({
  appName: 'InEat',
  baseURL: process.env.BETTER_AUTH_URL,
  basePath: '/auth',
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  trustedOrigins: [...configuredTrustedOrigins, MOBILE_APP_ORIGIN],
  plugins: [mobileAppPlugin, codePlugin],
  // Le reste du plugin de codes ne sert pas : autant ne pas l'exposer.
  disabledPaths: [
    '/sign-in/email-otp',
    '/forget-password/email-otp',
    '/email-otp/check-verification-otp',
    '/email-otp/request-email-change',
    '/email-otp/change-email',
  ],
  user: {
    modelName: 'User',
    fields: {
      image: 'avatarUrl',
    },
    additionalFields: {
      firstName: {
        type: 'string',
        defaultValue: '',
      },
      lastName: {
        type: 'string',
        defaultValue: '',
      },
      defaultServings: {
        type: 'number',
        defaultValue: 4,
      },
      primaryGoal: {
        type: 'string',
        required: false,
      },
      preferences: {
        type: 'json',
        defaultValue: {},
      },
    },
  },
  emailVerification: {
    expiresIn: 60 * 60,
    sendOnSignUp: emailEnabled,
    sendOnSignIn: emailEnabled,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }, request) => {
      if (!emailEnabled) return;
      if (isMobileRequest(request)) {
        await sendMobileVerificationCode(user.email);
        return;
      }
      await sendEmailVerificationEmail({
        to: user.email,
        name: user.name,
        verificationUrl: withEmailVerificationCallback(
          url,
          process.env.FRONTEND_URL,
        ),
      });
    },
    afterEmailVerification: async (verifiedUser) => {
      if (!emailEnabled) return;
      const appUrl = process.env.FRONTEND_URL?.trim().replace(/\/$/, '');
      if (!appUrl) {
        throw new Error('FRONTEND_URL is required to send the welcome email');
      }

      const user = await prisma.user.findUnique({
        where: { id: verifiedUser.id },
        select: { id: true, email: true, firstName: true },
      });
      if (!user) return;

      const suppression = await prisma.emailSuppression.findUnique({
        where: { recipientRef: createRecipientReference(user.email) },
        select: { recipientRef: true },
      });
      if (suppression) return;

      const claimedAt = new Date();
      const claim = await prisma.user.updateMany({
        where: { id: user.id, welcomeEmailSentAt: null },
        data: { welcomeEmailSentAt: claimedAt },
      });
      if (claim.count === 0) return;

      try {
        await sendWelcomeEmail({
          to: user.email,
          firstName: user.firstName,
          appUrl: `${appUrl}/app`,
          userId: user.id,
        });
      } catch (error) {
        await prisma.user.updateMany({
          where: { id: user.id, welcomeEmailSentAt: claimedAt },
          data: { welcomeEmailSentAt: null },
        });
        throw error;
      }
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: emailEnabled,
    minPasswordLength: 8,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl: url,
      });
    },
    password: {
      hash: hashPassword,
      verify: verifyPassword,
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (
        isCodeRequestPath(ctx.path) &&
        isRecord(ctx.body) &&
        typeof ctx.body.email === 'string'
      ) {
        const isAllowed = await allowCodeRequest(
          prisma,
          ctx.path,
          normalizeAuthEmail(ctx.body.email),
        );
        if (!isAllowed) {
          throw new APIError('TOO_MANY_REQUESTS', {
            code: TOO_MANY_CODES,
            message: 'Too many codes requested',
          });
        }
        return;
      }

      if (
        !isEmailAuthPath(ctx.path) ||
        !isRecord(ctx.body) ||
        typeof ctx.body.email !== 'string'
      ) {
        return;
      }

      const email = normalizeAuthEmail(ctx.body.email);
      if (isSignUpEmailPath(ctx.path)) {
        const existingUser = await prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM "User"
          WHERE LOWER(BTRIM(email)) = ${email}
          LIMIT 1
        `;

        if (existingUser.length > 0) {
          throw new APIError('UNPROCESSABLE_ENTITY', {
            code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
            message: 'User already exists. Use another email.',
          });
        }
      }

      if (ctx.path.endsWith('/sign-in/email')) {
        const account = await prisma.user.findUnique({
          where: { email },
          select: { id: true, accountStatus: true, suspendedUntil: true },
        });
        if (
          account?.accountStatus === 'SUSPENDED' &&
          account.suspendedUntil &&
          account.suspendedUntil.getTime() <= Date.now()
        ) {
          await prisma.user.update({
            where: { id: account.id },
            data: {
              accountStatus: 'ACTIVE',
              accountStatusChangedAt: new Date(),
              suspendedUntil: null,
              moderationReason: null,
            },
          });
        } else if (account && account.accountStatus !== 'ACTIVE') {
          throw new APIError('FORBIDDEN', {
            message: "Ce compte n'est pas accessible.",
          });
        }
      }

      return {
        context: {
          ...ctx,
          body: {
            ...ctx.body,
            email,
          },
        },
      };
    }),
  },
  advanced: {
    cookiePrefix: 'ineat',
    defaultCookieAttributes: {
      sameSite: 'none',
      secure: true,
    },
  },
});

export type InEatAuth = typeof auth;
export default auth;
