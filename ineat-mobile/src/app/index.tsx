import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { authClient } from '@/lib/auth-client';

/** Accueil provisoire : il confirme la connexion en attendant l'inventaire. */
export default function HomeScreen(): ReactElement {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = async (): Promise<void> => {
    try {
      const { error: signOutError } = await authClient.signOut();
      setError(signOutError ? 'Déconnexion impossible. Réessayez.' : null);
    } catch {
      setError('Déconnexion impossible. Réessayez.');
    }
  };

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-canvas px-6">
      <Text
        accessibilityRole="header"
        className="text-center font-sans-bold text-3xl text-neutral-900"
      >
        {`Bonjour ${session?.user.name ?? ''}`.trim()}
      </Text>
      <Text className="text-center font-sans text-base text-neutral-600">
        Vous êtes connecté à InEat.
      </Text>
      {error !== null && (
        <Text className="font-sans text-base text-danger-700">{error}</Text>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={(): void => router.push('/carrefour')}
        className="h-12 items-center justify-center rounded-md bg-accent-600 px-5 active:bg-accent-800"
      >
        <Text className="font-sans-medium text-base text-surface">
          Récupérer mes courses Carrefour
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={handleSignOut}
        className="h-12 items-center justify-center rounded-md border border-neutral-300 bg-surface px-5 active:bg-neutral-100"
      >
        <Text className="font-sans-medium text-base text-neutral-900">
          Se déconnecter
        </Text>
      </Pressable>
    </View>
  );
}
