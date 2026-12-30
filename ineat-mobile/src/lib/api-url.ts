import Constants from 'expo-constants';

const LOCAL_API_PORT = 3000;

/**
 * Adresse du backend. En développement, sans EXPO_PUBLIC_API_URL, on vise
 * l'ordinateur qui sert l'app : le téléphone ne peut pas joindre « localhost ».
 */
const resolveApiUrl = (): string => {
  const configuredUrl: string | undefined =
    process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configuredUrl) return configuredUrl.replace(/\/$/, '');

  const developmentHost: string | undefined =
    Constants.expoConfig?.hostUri?.split(':')[0];
  if (__DEV__ && developmentHost) {
    return `http://${developmentHost}:${LOCAL_API_PORT}`;
  }

  throw new Error('EXPO_PUBLIC_API_URL est requis pour contacter le backend');
};

export const API_URL: string = resolveApiUrl();
