import '@/global.css';

import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import type { ReactElement } from 'react';

import { AppHeader } from '@/components/app-header';
import { CarrefourProvider } from '@/components/carrefour-provider';
import { ProfileProvider } from '@/components/profile-provider';
import { authClient } from '@/lib/auth-client';

const WITH_HEADER = {
  headerShown: true,
  header: (): ReactElement => <AppHeader />,
};

void SplashScreen.preventAutoHideAsync();

export default function RootLayout(): ReactElement | null {
  const [fontsLoaded, fontsError] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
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
    <ProfileProvider
      key={session?.user.id ?? 'signed-out'}
      isSignedIn={isSignedIn}
    >
      <StatusBar style="dark" />
      <CarrefourProvider userId={session?.user.id}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={isSignedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="aide" options={WITH_HEADER} />
            <Stack.Screen name="ajouter" options={WITH_HEADER} />
            <Stack.Screen name="notifications" options={WITH_HEADER} />
            <Stack.Screen name="product/[id]" options={WITH_HEADER} />
            <Stack.Screen name="bienvenue" />
            <Stack.Screen name="carrefour" />
            <Stack.Screen name="essai" />
            <Stack.Screen name="invoice/[id]" />
            <Stack.Screen name="parametres/index" options={WITH_HEADER} />
            <Stack.Screen name="parametres/abonnement" options={WITH_HEADER} />
            <Stack.Screen name="parametres/carrefour" options={WITH_HEADER} />
            <Stack.Screen
              name="parametres/notifications"
              options={WITH_HEADER}
            />
            <Stack.Screen name="parametres/securite" options={WITH_HEADER} />
            <Stack.Screen name="parametres/suppression" options={WITH_HEADER} />
            <Stack.Screen name="premium" />
            <Stack.Screen name="profil/index" options={WITH_HEADER} />
            <Stack.Screen name="profil/informations" options={WITH_HEADER} />
            <Stack.Screen name="profil/photo" options={WITH_HEADER} />
            <Stack.Screen name="profil/restrictions" options={WITH_HEADER} />
            <Stack.Screen name="recette/[id]" options={WITH_HEADER} />
            <Stack.Screen name="recherche" options={WITH_HEADER} />
            <Stack.Screen name="scanner" />
          </Stack.Protected>
          <Stack.Protected guard={!isSignedIn}>
            <Stack.Screen name="login" />
            <Stack.Screen name="inscription" />
            <Stack.Screen name="mot-de-passe-oublie" />
            <Stack.Screen name="verification" />
          </Stack.Protected>
        </Stack>
      </CarrefourProvider>
    </ProfileProvider>
  );
}
