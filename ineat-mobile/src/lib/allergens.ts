/**
 * Repérage indicatif des allergènes majeurs (règlement UE 1169/2011) dans une
 * liste d'ingrédients. Simple aide à la lecture : l'étiquette fait foi.
 */
const ALLERGEN_GROUPS: { label: string; keywords: string[] }[] = [
  {
    label: 'Gluten',
    keywords: [
      'gluten',
      'blé',
      'seigle',
      'orge',
      'avoine',
      'épeautre',
      'kamut',
    ],
  },
  {
    label: 'Lait',
    keywords: [
      'lait',
      'lactose',
      'crème',
      'beurre',
      'fromage',
      'lactosérum',
      'caséine',
      'babeurre',
    ],
  },
  { label: 'Œufs', keywords: ['oeuf'] },
  { label: 'Arachides', keywords: ['arachide', 'cacahuète', 'cacahouète'] },
  {
    label: 'Fruits à coque',
    keywords: [
      'noix',
      'amande',
      'noisette',
      'pistache',
      'cajou',
      'pécan',
      'macadamia',
    ],
  },
  { label: 'Soja', keywords: ['soja', 'soya'] },
  {
    label: 'Poisson',
    keywords: ['poisson', 'thon', 'saumon', 'cabillaud', 'anchois', 'sardine'],
  },
  {
    label: 'Crustacés',
    keywords: ['crustacé', 'crevette', 'crabe', 'homard', 'langoustine'],
  },
  {
    label: 'Mollusques',
    keywords: [
      'mollusque',
      'moule',
      'huître',
      'calmar',
      'calamar',
      'seiche',
      'poulpe',
    ],
  },
  { label: 'Céleri', keywords: ['céleri'] },
  { label: 'Moutarde', keywords: ['moutarde'] },
  { label: 'Sésame', keywords: ['sésame'] },
  {
    label: 'Sulfites',
    keywords: ['sulfite', 'disulfite', 'métabisulfite', 'anhydride sulfureux'],
  },
  { label: 'Lupin', keywords: ['lupin'] },
];

/** Expressions traitées avant les mots seuls : « lait de coco » n'est pas du lait. */
const COMPOUND_TERMS: { phrase: string; label: string | null }[] = [
  { phrase: 'noix de coco', label: null },
  { phrase: 'noix de muscade', label: null },
  { phrase: 'lait de coco', label: null },
  { phrase: 'crème de coco', label: null },
  { phrase: 'beurre de cacao', label: null },
  { phrase: 'beurre de karité', label: null },
  { phrase: 'crème de marrons', label: null },
  { phrase: "lait d'amande", label: 'Fruits à coque' },
  { phrase: 'beurre de cacahuète', label: 'Arachides' },
  { phrase: 'noix de saint-jacques', label: 'Mollusques' },
];

const LETTER = 'a-zà-öø-ÿ';

const normalize = (value: string): string =>
  value.toLowerCase().replace(/œ/g, 'oe').replace(/’/g, "'");

/** Mot entier, au singulier ou au pluriel, sans toucher à « laitue ». */
const wordPattern = (word: string): RegExp =>
  new RegExp(`(^|[^${LETTER}])${word}[sx]?(?![${LETTER}])`, 'g');

/** Libellés des allergènes repérés, sans doublon, dans l'ordre réglementaire. */
export const detectAllergens = (ingredients: string): string[] => {
  // Open Food Facts entoure les allergènes de « _ ».
  let text: string = normalize(ingredients).replace(/_/g, ' ');
  const found = new Set<string>();
  for (const { phrase, label } of COMPOUND_TERMS) {
    const remaining: string = text.replace(wordPattern(phrase), '$1 ');
    if (label !== null && remaining !== text) found.add(label);
    text = remaining;
  }
  for (const { label, keywords } of ALLERGEN_GROUPS) {
    if (
      keywords.some((keyword: string): boolean =>
        wordPattern(keyword).test(text),
      )
    ) {
      found.add(label);
    }
  }
  return ALLERGEN_GROUPS.map(({ label }): string => label).filter(
    (label: string): boolean => found.has(label),
  );
};
