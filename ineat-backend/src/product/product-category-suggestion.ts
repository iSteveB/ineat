import type { INVOICE_CATEGORY_SLUGS } from '../invoice/services/invoice-product-classification';

export type ProductCategorySlug = (typeof INVOICE_CATEGORY_SLUGS)[number];

/**
 * Règles lues dans l'ordre : la première qui correspond l'emporte. Un plat
 * surgelé reste ainsi « surgelé », et des légumes en conserve vont au placard.
 */
const RULES: ReadonlyArray<{ slug: ProductCategorySlug; tags: string[] }> = [
  {
    slug: 'surgeles',
    tags: [
      'en:frozen-foods',
      'en:frozen-desserts',
      'en:ice-creams-and-sorbets',
    ],
  },
  {
    slug: 'epicerie-sucree',
    tags: [
      'en:sweet-snacks',
      'en:biscuits-and-cakes',
      'en:chocolates',
      'en:confectioneries',
      'en:sweet-spreads',
      'en:jams',
      'en:honeys',
      'en:sugars',
      'en:breakfast-cereals',
      'en:compotes',
      'en:dried-fruits',
    ],
  },
  { slug: 'epicerie-salee', tags: ['en:canned-foods'] },
  {
    slug: 'produits-laitiers',
    tags: ['en:dairies', 'en:cheeses', 'en:yogurts', 'en:butters'],
  },
  { slug: 'boissons', tags: ['en:beverages'] },
  {
    slug: 'viandes-et-poissons',
    tags: [
      'en:meats-and-their-products',
      'en:meats',
      'en:seafood',
      'en:fishes',
      'en:eggs',
    ],
  },
  {
    slug: 'epicerie-salee',
    tags: [
      'en:salty-snacks',
      'en:pastas',
      'en:rices',
      'en:cereals-and-their-products',
      'en:legumes-and-their-products',
      'en:sauces',
      'en:condiments',
      'en:soups',
      'en:breads',
      'en:fats',
    ],
  },
  {
    slug: 'fruits-et-legumes',
    tags: ['en:fruits', 'en:vegetables', 'en:potatoes'],
  },
];

/** Catégorie proposée d'après Open Food Facts, `null` en cas de doute. */
export const suggestProductCategory = (
  tags: readonly string[],
): ProductCategorySlug | null =>
  RULES.find((rule) => rule.tags.some((tag) => tags.includes(tag)))?.slug ??
  null;
