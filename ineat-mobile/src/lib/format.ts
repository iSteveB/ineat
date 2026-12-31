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

const shortDateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const fullDateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const numericDateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const monthFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long' });

// Les mois du backend (« 2026-12 ») commencent à minuit UTC.
const shortMonthFormat = new Intl.DateTimeFormat('fr-FR', {
  month: 'short',
  timeZone: 'UTC',
});
const longMonthFormat = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  timeZone: 'UTC',
});

const monthYearFormat = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const weekdayFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export const formatCurrency = (value: number): string =>
  currencyFormat.format(value);

/** Sans centimes quand le montant est rond, comme « 300 € ». */
export const formatRoundCurrency = (value: number): string =>
  Number.isInteger(value)
    ? formatCurrency(value).replace(/,00/, '')
    : formatCurrency(value);

export const formatDate = (isoDate: string): string =>
  dateFormat.format(new Date(isoDate));

/** Comme « 28 déc. ». */
export const formatShortDate = (isoDate: string): string =>
  shortDateFormat.format(new Date(isoDate));

/** Avec l'année : une date de péremption peut être lointaine. */
export const formatFullDate = (isoDate: string): string =>
  fullDateFormat.format(new Date(isoDate));

/** Date compacte, comme « 31/12/2026 ». */
export const formatNumericDate = (isoDate: string): string =>
  numericDateFormat.format(new Date(isoDate));

/** Un moment précis, à l'heure du téléphone. */
export const formatDateTime = (isoDate: string): string =>
  dateTimeFormat.format(new Date(isoDate));

/** Jour « AAAA-MM-JJ » (ou date ISO à minuit UTC) à minuit, heure locale. */
export const toLocalDate = (isoDate: string): Date => {
  const [year = 0, month = 1, day = 1] = isoDate
    .slice(0, 10)
    .split('-')
    .map(Number);
  return new Date(year, month - 1, day);
};

/** L'inverse de `toLocalDate` : le jour affiché par le téléphone. */
export const toDay = (date: Date): string =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

/** Prix à placer dans un champ de saisie, sans symbole. */
export const formatPrice = (price: number | null | undefined): string =>
  typeof price === 'number' ? price.toFixed(2).replace('.', ',') : '';

/** Accepte « 3,49 » comme « 3.49 » ; renvoie `null` si ce n'est pas un prix. */
export const parsePrice = (value: string): number | null => {
  const normalized: string = value.replace(/[\s€]/g, '').replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(normalized) ? Number(normalized) : null;
};

/** Le jour en toutes lettres, comme « Mercredi 30 décembre ». */
export const formatWeekday = (date: Date): string => {
  const label: string = weekdayFormat.format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** Comme « Budget de décembre » ou « Budget d’avril ». */
export const formatBudgetMonth = (date: Date): string => {
  const month: string = monthFormat.format(date);
  return `Budget ${/^[ao]/.test(month) ? 'd’' : 'de '}${month}`;
};

/** Mois « AAAA-MM » en toutes lettres, ou abrégé comme « déc. ». */
export const formatMonth = (month: string, isShort: boolean): string =>
  (isShort ? shortMonthFormat : longMonthFormat).format(
    new Date(`${month}-01T00:00:00.000Z`),
  );

/** Mois « AAAA-MM » avec son année, comme « Décembre 2026 ». */
export const formatMonthYear = (month: string): string => {
  const label: string = monthYearFormat.format(
    new Date(`${month}-01T00:00:00.000Z`),
  );
  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** Le mois en cours sur le téléphone, au format « AAAA-MM ». */
export const getCurrentMonth = (): string => toDay(new Date()).slice(0, 7);

export const shiftMonth = (month: string, offset: number): string => {
  const [year = 0, monthNumber = 1] = month.split('-').map(Number);
  return toDay(new Date(year, monthNumber - 1 + offset, 1)).slice(0, 7);
};

export const countProducts = (count: number): string =>
  `${count} ${count < 2 ? 'produit' : 'produits'}`;

export const plural = (
  count: number,
  singular: string,
  pluralForm: string,
): string => (count > 1 ? pluralForm : singular);
