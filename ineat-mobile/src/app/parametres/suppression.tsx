import type { LucideIcon } from 'lucide-react-native';
import BellRing from 'lucide-react-native/icons/bell-ring';
import Leaf from 'lucide-react-native/icons/leaf';
import PiggyBank from 'lucide-react-native/icons/piggy-bank';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Linking, ScrollView, Text, TextInput, View } from 'react-native';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { Field, INPUT_CLASS_NAME } from '@/components/form-fields';
import { KeyboardSpace } from '@/components/keyboard-space';
import { useProfile } from '@/components/profile-provider';
import {
  deleteAccount,
  DELETE_CONFIRMATION,
  isDeleteConfirmed,
} from '@/lib/account';
import { getErrorMessage } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { forgetKnownInvoices } from '@/lib/carrefour';
import { forgetWatchState } from '@/lib/carrefour-watch';
import { COLORS } from '@/lib/colors';
import { getSubscriptionStore, hasPaidPlan } from '@/lib/subscription';
import { useBottomInset } from '@/lib/use-keyboard';

interface Benefit {
  icon: LucideIcon;
  label: string;
}

const BENEFITS: Benefit[] = [
  { icon: Leaf, label: 'Moins de gaspillage alimentaire' },
  { icon: BellRing, label: 'Des alertes avant la péremption' },
  { icon: PiggyBank, label: 'Un budget alimentaire maîtrisé' },
];

function ConfirmationStep({ onKeep }: { onKeep: () => void }): ReactElement {
  const { data: session } = authClient.useSession();
  const { profile } = useProfile();
  const store = profile === null ? null : getSubscriptionStore(profile);
  const [confirmation, setConfirmation] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const confirmDeletion = async (): Promise<void> => {
    setError(null);
    setIsDeleting(true);
    try {
      await deleteAccount();
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
      setIsDeleting(false);
      return;
    }
    // Le compte n'existe plus : il reste à effacer ce que garde le téléphone.
    // Fermer la session ramène à la connexion, même si le serveur la refuse.
    await Promise.allSettled([
      session === null
        ? Promise.resolve()
        : forgetKnownInvoices(session.user.id),
      session === null ? Promise.resolve() : forgetWatchState(session.user.id),
      authClient.signOut(),
    ]);
  };

  return (
    <>
      <View>
        <Text accessibilityRole="header" className="type-h1 text-neutral-900">
          Supprimer définitivement votre compte ?
        </Text>
        <Text className="font-sans text-base text-neutral-600">
          Votre stock, vos recettes, votre budget et vos factures seront
          effacés.
          {store === null && ' Un abonnement en cours sera arrêté aussitôt.'}
        </Text>
      </View>
      {store !== null && profile !== null && hasPaidPlan(profile) && (
        <View className="gap-3 rounded-md bg-warning-50 p-4">
          <Text className="font-sans-medium text-sm text-warning-700">
            Supprimer votre compte n’arrête pas votre abonnement : seul{' '}
            {store.name} peut le faire. Résiliez-le d’abord pour ne plus être
            débité.
          </Text>
          <Button
            label="Résilier mon abonnement"
            variant="secondary"
            onPress={(): void => void Linking.openURL(store.url)}
          />
        </View>
      )}
      <View className="card gap-5 p-4">
        <Text className="font-sans text-base text-neutral-900">
          Pour confirmer, saisissez la phrase suivante :{'\n'}
          <Text className="font-sans-semibold">{DELETE_CONFIRMATION}</Text>
        </Text>
        <Field label="Phrase de confirmation">
          <TextInput
            accessibilityLabel="Phrase de confirmation"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect={false}
            editable={!isDeleting}
            onChangeText={setConfirmation}
            value={confirmation}
            className={INPUT_CLASS_NAME}
          />
        </Field>
        {error !== null && <ErrorNotice message={error} />}
        <View className="gap-3">
          <Button
            label={isDeleting ? 'Suppression…' : 'Supprimer définitivement'}
            variant="error"
            isBusy={isDeleting}
            isDisabled={!isDeleteConfirmed(confirmation)}
            onPress={(): void => void confirmDeletion()}
          />
          <Button
            label="Conserver mon compte"
            variant="secondary"
            isDisabled={isDeleting}
            onPress={onKeep}
          />
        </View>
      </View>
    </>
  );
}

export default function DeleteAccountScreen(): ReactElement {
  const router = useRouter();
  const bottomInset: number = useBottomInset();
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  const keepAccount = (): void =>
    router.canGoBack() ? router.back() : router.replace('/parametres');

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      >
        <BackLink label="Retour" />
        {isConfirming ? (
          <ConfirmationStep onKeep={keepAccount} />
        ) : (
          <>
            <View>
              <Text
                accessibilityRole="header"
                className="type-h1 text-neutral-900"
              >
                Avant de partir…
              </Text>
              <Text className="font-sans text-base text-neutral-600">
                En conservant votre compte, InEat continue de vous aider au
                quotidien.
              </Text>
            </View>
            <View className="card gap-3 p-4">
              {BENEFITS.map(({ icon: Icon, label }: Benefit): ReactElement => (
                <View
                  key={label}
                  className="flex-row items-center gap-3 rounded-lg bg-accent-50 p-3"
                >
                  <Icon size={20} color={COLORS.accent700} />
                  <Text className="flex-1 font-sans text-base text-neutral-900">
                    {label}
                  </Text>
                </View>
              ))}
            </View>
            <View className="gap-3">
              <Button label="Conserver mon compte" onPress={keepAccount} />
              <Button
                label="Supprimer quand même"
                variant="secondary"
                onPress={(): void => setIsConfirming(true)}
              />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardSpace>
  );
}
