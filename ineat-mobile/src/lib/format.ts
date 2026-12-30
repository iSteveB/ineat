const currencyFormat = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
});
const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  // Les dates d'achat sont enregistrées à minuit UTC.
  timeZone: 'UTC',
});

export const formatCurrency = (value: number): string =>
  currencyFormat.format(value);

export const formatDate = (isoDate: string): string =>
  dateFormat.format(new Date(isoDate));
