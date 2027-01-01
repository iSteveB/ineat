import { requestApi } from '@/lib/api';

export const SUPPORT_SUBJECTS = [
  'ACCOUNT',
  'TECHNICAL_ISSUE',
  'ORDER_OR_SUBSCRIPTION',
  'FEATURE_REQUEST',
  'OTHER',
] as const;

export type SupportSubject = (typeof SUPPORT_SUBJECTS)[number];

export const SUPPORT_SUBJECT_LABELS: Record<SupportSubject, string> = {
  ACCOUNT: 'Mon compte',
  TECHNICAL_ISSUE: 'Problème technique',
  ORDER_OR_SUBSCRIPTION: 'Commande ou abonnement',
  FEATURE_REQUEST: 'Proposer une fonctionnalité',
  OTHER: 'Autre',
};

/** Limites acceptées par l'API. */
export const MIN_MESSAGE_LENGTH = 10;
export const MAX_MESSAGE_LENGTH = 2000;

export const sendSupportMessage = async (
  subject: SupportSubject,
  message: string,
): Promise<void> => {
  await requestApi('/support/messages', {
    method: 'POST',
    body: JSON.stringify({ subject, message }),
  });
};
