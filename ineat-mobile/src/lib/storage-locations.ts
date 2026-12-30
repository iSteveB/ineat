export const STORAGE_LOCATIONS: readonly string[] = [
  'Réfrigérateur',
  'Congélateur',
  'Placard',
  'Cave',
  'Fruits et légumes',
  'Autre',
];

// L'analyse des factures et les anciennes données enregistrent des codes.
const LEGACY_LOCATIONS: ReadonlyMap<string, string> = new Map<string, string>([
  ['refrigerateur', 'Réfrigérateur'],
  ['congelateur', 'Congélateur'],
  ['placard', 'Placard'],
  ['garde-manger', 'Placard'],
  ['cellier', 'Cave'],
  ['cave', 'Cave'],
  ['fruitier', 'Fruits et légumes'],
  ['autre', 'Autre'],
]);

/** Ramène un code de rangement au libellé affiché dans l'app. */
export const toStorageLabel = (value: string): string => {
  const key: string = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return LEGACY_LOCATIONS.get(key) ?? value;
};
