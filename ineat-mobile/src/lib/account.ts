import { requestApi } from '@/lib/api';

export const MIN_PASSWORD_LENGTH = 8;

/** Phrase attendue telle quelle par le backend. */
export const DELETE_CONFIRMATION = 'SUPPRIMER DÉFINITIVEMENT MON COMPTE';

/** L'abonnement et les fichiers sont supprimés avant la réponse. */
const DELETE_TIMEOUT_MS = 60_000;

const simplify = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

/** Majuscules et accents sont pénibles au clavier d'un téléphone : on les tolère. */
export const isDeleteConfirmed = (text: string): boolean =>
  simplify(text) === simplify(DELETE_CONFIRMATION);

export const updatePassword = async (
  currentPassword: string,
  newPassword: string,
): Promise<void> => {
  await requestApi('/user/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
};

export const deleteAccount = async (): Promise<void> => {
  await requestApi(
    '/user/me',
    {
      method: 'DELETE',
      body: JSON.stringify({ confirmation: DELETE_CONFIRMATION }),
    },
    DELETE_TIMEOUT_MS,
  );
};
