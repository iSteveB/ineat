import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

import { API_URL } from '@/lib/api-url';

export const authClient = createAuthClient({
  baseURL: API_URL,
  basePath: '/auth',
  plugins: [
    expoClient({
      scheme: 'ineat',
      storagePrefix: 'ineat',
      // Doit rester identique à `advanced.cookiePrefix` du backend.
      cookiePrefix: 'ineat',
      storage: SecureStore,
    }),
  ],
});
