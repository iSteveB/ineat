import type { LucideIcon } from 'lucide-react-native';
import Lock from 'lucide-react-native/icons/lock';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { TextInputInstance } from 'react-native';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { Field } from '@/components/form-fields';
import { KeyboardSpace } from '@/components/keyboard-space';
import { PasswordInput } from '@/components/password-input';
import { SuccessNotice } from '@/components/success-notice';
import { updatePassword } from '@/lib/account';
import { getErrorMessage } from '@/lib/api';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth';
import { COLORS } from '@/lib/colors';
import { useBottomInset } from '@/lib/use-keyboard';

function CardTitle({
  icon: Icon,
  title,
  isDanger = false,
}: {
  icon: LucideIcon;
  title: string;
  isDanger?: boolean;
}): ReactElement {
  return (
    <View className="flex-row items-center gap-3">
      <View
        className={`size-10 items-center justify-center rounded-md ${
          isDanger ? 'bg-danger-50' : 'bg-accent-50'
        }`}
      >
        <Icon
          size={20}
          color={isDanger ? COLORS.danger700 : COLORS.accent700}
        />
      </View>
      <Text
        accessibilityRole="header"
        className="type-h2 flex-1 text-neutral-900"
      >
        {title}
      </Text>
    </View>
  );
}

function PasswordCard(): ReactElement {
  const newPasswordRef = useRef<TextInputInstance>(null);
  const confirmationRef = useRef<TextInputInstance>(null);
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmation, setConfirmation] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isTooShort: boolean =
    newPassword.length > 0 && newPassword.length < MIN_PASSWORD_LENGTH;
  const isDifferent: boolean =
    confirmation.length > 0 && confirmation !== newPassword;
  const canSave: boolean =
    currentPassword.length > 0 &&
    newPassword.length >= MIN_PASSWORD_LENGTH &&
    confirmation === newPassword;

  const save = async (): Promise<void> => {
    if (!canSave || isSaving) return;
    setError(null);
    setIsSaved(false);
    setIsSaving(true);
    try {
      await updatePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setIsSaved(true);
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View className="card gap-5 p-4">
      <View className="gap-2">
        <CardTitle icon={Lock} title="Modifier mon mot de passe" />
        <Text className="font-sans text-sm text-neutral-600">
          Choisissez un mot de passe que vous n’utilisez nulle part ailleurs.
        </Text>
      </View>
      <Field label="Mot de passe actuel">
        <PasswordInput
          label="Mot de passe actuel"
          value={currentPassword}
          isDisabled={isSaving}
          onChangeText={setCurrentPassword}
          returnKeyType="next"
          onSubmit={(): void => newPasswordRef.current?.focus()}
        />
      </Field>
      <Field label="Nouveau mot de passe">
        <PasswordInput
          ref={newPasswordRef}
          label="Nouveau mot de passe"
          value={newPassword}
          isNew
          isDisabled={isSaving}
          onChangeText={setNewPassword}
          returnKeyType="next"
          onSubmit={(): void => confirmationRef.current?.focus()}
        />
        <Text
          className={`font-sans text-sm ${
            isTooShort ? 'text-danger-700' : 'text-neutral-600'
          }`}
        >
          {MIN_PASSWORD_LENGTH} caractères minimum
        </Text>
      </Field>
      <Field label="Confirmer le mot de passe">
        <PasswordInput
          ref={confirmationRef}
          label="Confirmer le mot de passe"
          value={confirmation}
          isNew
          isDisabled={isSaving}
          onChangeText={setConfirmation}
          returnKeyType="go"
          onSubmit={(): void => void save()}
        />
        {isDifferent && (
          <Text
            accessibilityLiveRegion="polite"
            className="font-sans text-sm text-danger-700"
          >
            Les deux mots de passe sont différents
          </Text>
        )}
      </Field>
      {error !== null && <ErrorNotice message={error} />}
      {isSaved && (
        <SuccessNotice
          title="Mot de passe modifié"
          description="Utilisez-le à votre prochaine connexion."
        />
      )}
      <Button
        label={isSaving ? 'Enregistrement…' : 'Modifier le mot de passe'}
        isBusy={isSaving}
        isDisabled={!canSave}
        onPress={(): void => void save()}
      />
    </View>
  );
}

export default function SecurityScreen(): ReactElement {
  const router = useRouter();
  const bottomInset: number = useBottomInset();

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      >
        <BackLink label="Retour" />
        <View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Sécurité et confidentialité
          </Text>
          <Text className="font-sans text-base text-neutral-600">
            Votre mot de passe et vos données.
          </Text>
        </View>
        <PasswordCard />
        <View className="card gap-4 p-4">
          <CardTitle icon={Trash2} title="Supprimer mon compte" isDanger />
          <View className="gap-4 rounded-lg bg-danger-50 p-4">
            <Text className="font-sans text-sm text-neutral-900">
              Cette action supprimera définitivement votre compte et les données
              associées, à l’exception des documents conservés conformément à
              nos obligations légales.
            </Text>
            <Button
              label="Supprimer mon compte"
              icon={Trash2}
              variant="error"
              onPress={(): void => router.push('/parametres/suppression')}
            />
          </View>
        </View>
      </ScrollView>
    </KeyboardSpace>
  );
}
