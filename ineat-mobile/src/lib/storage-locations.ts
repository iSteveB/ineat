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

const STORAGE_BY_CATEGORY: ReadonlyMap<string, string> = new Map<
  string,
  string
>([
  ['viandes-et-poissons', 'Réfrigérateur'],
  ['produits-laitiers', 'Réfrigérateur'],
  ['surgeles', 'Congélateur'],
  ['fruits-et-legumes', 'Fruits et légumes'],
  ['boissons', 'Placard'],
  ['epicerie-salee', 'Placard'],
  ['epicerie-sucree', 'Placard'],
]);

/** Rangement habituel d'une catégorie, que l'utilisateur peut changer. */
export const suggestStorage = (categorySlug: string): string | null =>
  STORAGE_BY_CATEGORY.get(categorySlug) ?? null;
