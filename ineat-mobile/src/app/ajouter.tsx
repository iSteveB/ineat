import { useFocusEffect, useRouter } from 'expo-router';
import FileText from 'lucide-react-native/icons/file-text';
import PencilLine from 'lucide-react-native/icons/pencil-line';
import ScanLine from 'lucide-react-native/icons/scan-line';
import { useCallback, useState } from 'react';
import type { ReactElement } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddMethodCard } from '@/components/add-method-card';
import { BackLink } from '@/components/back-link';
import { ErrorNotice } from '@/components/error-notice';
import { PendingInvoiceList } from '@/components/pending-invoice-list';
import { useProfile } from '@/components/profile-provider';
import { getErrorMessage } from '@/lib/api';
import { listPendingInvoices } from '@/lib/invoice-review';
import type { PendingInvoice } from '@/lib/invoice-review';
import { getPaywallHref } from '@/lib/paywall';

export default function AddProductScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const canImport: boolean | undefined = profile?.capabilities.canImportDrive;
  const isImportLocked: boolean = canImport === false;
  const [invoices, setInvoices] = useState<PendingInvoice[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadInvoices = useCallback(async (): Promise<void> => {
    try {
      setInvoices(await listPendingInvoices(canImport));
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, [canImport]);

  useFocusEffect(
    useCallback((): void => {
      void loadInvoices();
    }, [loadInvoices]),
  );

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="gap-4 p-4"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <BackLink label="Retour" />

      <View>
        <Text accessibilityRole="header" className="type-h1 text-neutral-900">
          Ajouter un produit
        </Text>
        <Text className="font-sans text-base text-neutral-600">
          Choisissez comment ajouter vos courses.
        </Text>
      </View>

      {error !== null && (
        <ErrorNotice
          message={error}
          onRetry={(): void => void loadInvoices()}
        />
      )}
      {invoices.length > 0 && <PendingInvoiceList invoices={invoices} />}

      <View className="gap-3">
        <AddMethodCard
          icon={FileText}
          title="Récupérer mes courses Carrefour"
          description={
            isImportLocked
              ? 'Ajoutez toutes vos courses d’un coup, depuis votre compte Carrefour. Disponible avec Premium.'
              : 'InEat va chercher vos nouvelles factures dans votre compte Carrefour, pour tout ajouter d’un coup.'
          }
          isRecommended
          isPremium={isImportLocked}
          onPress={(): void =>
            router.push(
              profile !== null && isImportLocked
                ? getPaywallHref(profile, 'DRIVE')
                : '/carrefour',
            )
          }
        />
        <AddMethodCard
          icon={ScanLine}
          title="Scanner un code-barres"
          description="Le nom, le Nutri-Score et une date estimée seront remplis automatiquement."
          onPress={(): void => router.push('/scanner')}
        />
        <AddMethodCard
          icon={PencilLine}
          title="Rechercher ou saisir un produit"
          description="Recherchez un produit par son nom ou saisissez ses informations."
          onPress={(): void => router.push('/recherche')}
        />
      </View>
    </ScrollView>
  );
}
