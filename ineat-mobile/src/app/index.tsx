import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { authClient } from '@/lib/auth-client';
import { formatDate } from '@/lib/format';
import { listPendingInvoices } from '@/lib/invoice-review';
import type { PendingInvoice } from '@/lib/invoice-review';

/** Accueil provisoire : il confirme la connexion en attendant le tableau de bord. */
export default function HomeScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: session } = authClient.useSession();
  const [error, setError] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<PendingInvoice[]>([]);

  useFocusEffect(
    useCallback((): void => {
      // Sans réseau, l'accueil garde la dernière liste connue.
      listPendingInvoices().then(setInvoices, (): void => undefined);
    }, []),
  );

  const handleSignOut = async (): Promise<void> => {
    try {
      const { error: signOutError } = await authClient.signOut();
      setError(signOutError ? 'Déconnexion impossible. Réessayez.' : null);
    } catch {
      setError('Déconnexion impossible. Réessayez.');
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="grow items-center justify-center gap-6 px-6"
      contentContainerStyle={{
        paddingTop: insets.top + 24,
        paddingBottom: insets.bottom + 24,
      }}
    >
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
      {invoices.length > 0 && (
        <View className="w-full gap-3">
          <Text
            accessibilityRole="header"
            className="font-sans-bold text-xl text-neutral-900"
          >
            Courses à ranger
          </Text>
          {invoices.map(
            (invoice: PendingInvoice): ReactElement => (
              <Pressable
                key={invoice.id}
                accessibilityRole="button"
                onPress={(): void =>
                  router.push({
                    pathname: '/invoice/[id]',
                    params: { id: invoice.id },
                  })
                }
                className="gap-1 rounded-lg border border-neutral-200 bg-surface p-4 active:bg-neutral-50"
              >
                <Text className="font-sans-medium text-base text-neutral-900">
                  {invoice.merchantName ?? 'Facture'}
                </Text>
                <Text className="font-sans text-sm text-neutral-600">
                  {`${formatDate(invoice.purchaseDate ?? invoice.createdAt)} · ${invoice.pendingItemCount} ${invoice.pendingItemCount === 1 ? 'produit' : 'produits'}`}
                </Text>
              </Pressable>
            ),
          )}
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={(): void => router.push('/stock')}
        className="h-12 items-center justify-center rounded-md bg-accent-600 px-5 active:bg-accent-800"
      >
        <Text className="font-sans-medium text-base text-surface">
          Voir mon stock
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={(): void => router.push('/carrefour')}
        className="h-12 items-center justify-center rounded-md border border-neutral-300 bg-surface px-5 active:bg-neutral-100"
      >
        <Text className="font-sans-medium text-base text-neutral-900">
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
    </ScrollView>
  );
}
