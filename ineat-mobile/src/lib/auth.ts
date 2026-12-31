import { z } from 'zod';

import { authClient } from '@/lib/auth-client';

export const MIN_PASSWORD_LENGTH = 8;
export const CODE_LENGTH = 6;
/** Délai entre deux codes, imposé par le backend. */
export const RESEND_DELAY_S = 60;

const NETWORK_ERROR =
  'Impossible de joindre InEat. Vérifiez votre connexion internet.';

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Adresse e-mail ou mot de passe incorrect',
  INVALID_OTP: 'Ce code est incorrect ou n’est plus valable.',
  OTP_EXPIRED: 'Ce code a expiré. Demandez-en un nouveau.',
  TOO_MANY_ATTEMPTS: 'Trop d’essais avec ce code. Demandez-en un nouveau.',
  TOO_MANY_CODES:
    'Un code est déjà parti récemment. Patientez un peu avant d’en demander un autre.',
  PASSWORD_TOO_SHORT: `Choisissez un mot de passe d’au moins ${MIN_PASSWORD_LENGTH} caractères.`,
  PASSWORD_TOO_LONG: 'Ce mot de passe est trop long.',
};

/** Erreur dont le message peut être montré tel quel. */
export class AuthError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

export const getAuthErrorMessage = (error: unknown): string =>
  error instanceof AuthError ? error.message : NETWORK_ERROR;

interface AuthResult {
  error: { code?: string; message?: string } | null;
}

const check = ({ error }: AuthResult, fallback: string): void => {
  if (error === null) return;
  throw new AuthError(ERROR_MESSAGES[error.code ?? ''] ?? fallback, error.code);
};

const postAuth = async (
  path: string,
  body: Record<string, string>,
  fallback: string,
): Promise<void> => {
  const result: AuthResult = await authClient.$fetch(path, {
    method: 'POST',
    body,
  });
  check(result, fallback);
};

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Indiquez une adresse e-mail valide, par exemple prenom@exemple.fr');

/** En cas de succès, la session change et l'app ouvre l'accueil. */
export const signIn = async (
  email: string,
  password: string,
): Promise<void> => {
  check(
    await authClient.signIn.email({ email, password }),
    'Connexion impossible. Réessayez dans un instant.',
  );
};

/** L'adresse attend encore son code : l'app en a reçu un nouveau. */
export const isEmailUnverified = (error: unknown): boolean =>
  error instanceof AuthError && error.code === 'EMAIL_NOT_VERIFIED';

interface NewAccount {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

/** Vrai s'il reste une adresse à confirmer, faux si la session est ouverte. */
export const signUp = async ({
  firstName,
  lastName,
  email,
  password,
}: NewAccount): Promise<boolean> => {
  const account = {
    email,
    password,
    name: `${firstName} ${lastName}`,
    firstName,
    lastName,
  };
  const { data, error } = await authClient.signUp.email(account);
  // Dire que le compte existe révélerait qui est inscrit : l'écran suivant
  // invite à se connecter si aucun code n'arrive.
  if (error?.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') return true;
  check({ error }, 'Impossible de créer le compte. Réessayez dans un instant.');
  return !data?.token;
};

export const verifyEmail = (email: string, otp: string): Promise<void> =>
  postAuth(
    '/email-otp/verify-email',
    { email, otp },
    'Impossible de vérifier ce code. Réessayez dans un instant.',
  );

const SEND_ERROR = 'Impossible d’envoyer le code. Réessayez dans un instant.';

export const sendVerificationCode = (email: string): Promise<void> =>
  postAuth(
    '/email-otp/send-verification-otp',
    { email, type: 'email-verification' },
    SEND_ERROR,
  );

export const sendPasswordCode = (email: string): Promise<void> =>
  postAuth('/email-otp/request-password-reset', { email }, SEND_ERROR);

export const resetPassword = (
  email: string,
  otp: string,
  password: string,
): Promise<void> =>
  postAuth(
    '/email-otp/reset-password',
    { email, otp, password },
    'Impossible de changer le mot de passe. Réessayez dans un instant.',
  );
