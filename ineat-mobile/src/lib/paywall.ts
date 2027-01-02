import type { Href } from 'expo-router';

import type { Profile } from '@/lib/profile';
import { canStartTrial } from '@/lib/subscription';

/** Ce que la personne voulait faire quand l'offre s'est ouverte. */
const PAYWALL_SOURCES = [
  'WELCOME',
  'RECIPES',
  'DRIVE',
  'STOCK',
  'DEFAULT',
] as const;
export type PaywallSource = (typeof PAYWALL_SOURCES)[number];

/** Le paramètre vient d'une adresse : une valeur inconnue est ignorée. */
export const toPaywallSource = (
  value: string | string[] | undefined,
): PaywallSource =>
  PAYWALL_SOURCES.find((source: PaywallSource): boolean => source === value) ??
  'DEFAULT';

/** L'essai tant qu'il reste à prendre, l'abonnement ensuite. */
export const getPaywallHref = (
  profile: Profile,
  source: PaywallSource,
): Href => ({
  pathname: canStartTrial(profile) ? '/essai' : '/premium',
  params: { source },
});

/** Les deux lignes du titre, la seconde en vert. */
export const PAYWALL_TITLES: Record<PaywallSource, [string, string]> = {
  WELCOME: ['Commencez avec', 'InEat Premium'],
  RECIPES: ['Fini le casse-tête', 'du dîner.'],
  DRIVE: ['Vos courses drive', 'se rangent seules.'],
  STOCK: ['Votre stock est plein.', 'Voyez plus grand.'],
  DEFAULT: ['Vos courses rangées.', 'Vos repas trouvés.'],
};
