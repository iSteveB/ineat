/** En production, l'envoi est actif sauf refus explicite ; ailleurs, il se demande. */
export const isEmailEnabled = (): boolean =>
  process.env.NODE_ENV === 'production'
    ? process.env.EMAIL_ENABLED !== 'false'
    : process.env.EMAIL_ENABLED === 'true';
