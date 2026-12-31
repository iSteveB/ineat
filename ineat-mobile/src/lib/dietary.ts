export interface DietaryOption {
  id: string;
  label: string;
}

export const ALLERGENS: DietaryOption[] = [
  { id: 'gluten', label: 'Gluten' },
  { id: 'lactose', label: 'Lactose' },
  { id: 'eggs', label: 'Œufs' },
  { id: 'nuts', label: 'Fruits à coque' },
  { id: 'peanuts', label: 'Arachides' },
  { id: 'soy', label: 'Soja' },
  { id: 'fish', label: 'Poisson' },
  { id: 'shellfish', label: 'Crustacés' },
  { id: 'molluscs', label: 'Mollusques' },
  { id: 'celery', label: 'Céleri' },
  { id: 'mustard', label: 'Moutarde' },
  { id: 'sesame', label: 'Sésame' },
  { id: 'sulphites', label: 'Sulfites' },
  { id: 'lupin', label: 'Lupin' },
];

export const DIETS: DietaryOption[] = [
  { id: 'vegetarian', label: 'Végétarien' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'pescatarian', label: 'Pescétarien' },
  { id: 'no-pork', label: 'Sans porc' },
  { id: 'dairy-free', label: 'Sans produit laitier' },
  { id: 'gluten-free', label: 'Sans gluten' },
];

export const getDietaryLabel = (id: string): string =>
  [...ALLERGENS, ...DIETS].find(
    (option: DietaryOption): boolean => option.id === id,
  )?.label ?? id;

/** Coche ou décoche une option. */
export const toggleOption = (ids: string[], id: string): string[] =>
  ids.includes(id)
    ? ids.filter((other: string): boolean => other !== id)
    : [...ids, id];
