import '@/global.css';

import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import type { ReactElement } from 'react';

import { authClient } from '@/lib/auth-client';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout(): ReactElement | null {
  const [fontsLoaded, fontsError] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_700Bold,
  });
  const { data: session, isPending } = authClient.useSession();

  const isSignedIn: boolean = session !== null;
  // Une session enregistrée suffit pour ouvrir l'app sans attendre le réseau.
  const isReady: boolean =
    (fontsLoaded || fontsError !== null) && (isSignedIn || !isPending);

  useEffect((): void => {
    if (isReady) void SplashScreen.hideAsync();
  }, [isReady]);

  if (!isReady) return null;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="stock" />
          <Stack.Screen name="product/[id]" />
          <Stack.Screen name="carrefour" />
          <Stack.Screen name="invoice/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
