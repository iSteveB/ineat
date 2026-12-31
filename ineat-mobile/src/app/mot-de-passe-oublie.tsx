import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';
import type { TextInputInstance } from 'react-native';

import { AuthField, AuthInput } from '@/components/auth-field';
import { AuthPage } from '@/components/auth-page';
import { Button } from '@/components/button';
import { CodeField, ResendButton } from '@/components/code-fields';
import { PasswordInput } from '@/components/password-input';
import { SuccessNotice } from '@/components/success-notice';
import {
  CODE_LENGTH,
  EmailSchema,
  getAuthErrorMessage,
  MIN_PASSWORD_LENGTH,
  resetPassword,
  sendPasswordCode,
  signIn,
} from '@/lib/auth';

type Step = 'EMAIL' | 'PASSWORD' | 'DONE';

export default function ForgotPasswordScreen(): ReactElement {
  const router = useRouter();
  const confirmationRef = useRef<TextInputInstance>(null);
  const [step, setStep] = useState<Step>('EMAIL');
  const [email, setEmail] = useState<string>('');
  const [code, setCode] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmation, setConfirmation] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const goToLogin = (): void => router.dismissTo('/login');

  const sendCode = async (): Promise<boolean> => {
    const parsed = EmailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Vérifiez votre adresse');
      return false;
    }
    setError(null);
    setIsLoading(true);
    try {
      await sendPasswordCode(parsed.data);
      setEmail(parsed.data);
      setCode('');
      setStep('PASSWORD');
      return true;
    } catch (sendError) {
      setError(getAuthErrorMessage(sendError));
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const save = async (): Promise<void> => {
    if (isLoading) return;
    if (code.length !== CODE_LENGTH) {
      setError(`Saisissez les ${CODE_LENGTH} chiffres du code reçu`);
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(
        `Choisissez un mot de passe d’au moins ${MIN_PASSWORD_LENGTH} caractères`,
      );
      return;
    }
    if (password !== confirmation) {
      setError('Les deux mots de passe sont différents');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      await resetPassword(email, code, password);
    } catch (resetError) {
      setError(getAuthErrorMessage(resetError));
      setIsLoading(false);
      return;
    }
    // Le mot de passe est changé, même si la connexion qui suit échoue.
    try {
      await signIn(email, password);
    } catch {
      setStep('DONE');
    } finally {
      setIsLoading(false);
    }
  };

  const footer = { label: 'Retour à la connexion', onPress: goToLogin };

  if (step === 'EMAIL') {
    return (
      <AuthPage
        title="Mot de passe oublié"
        description="Indiquez votre adresse e-mail, nous vous envoyons un code pour choisir un nouveau mot de passe."
        error={error}
        footer={footer}
      >
        <AuthField label="Adresse e-mail">
          <AuthInput
            label="Adresse e-mail"
            autoComplete="email"
            inputMode="email"
            isDisabled={isLoading}
            onChangeText={setEmail}
            onSubmitEditing={(): void => void sendCode()}
            placeholder="prenom@exemple.fr"
            returnKeyType="send"
            textContentType="username"
            value={email}
          />
        </AuthField>
        <Button
          label={isLoading ? 'Envoi…' : 'Recevoir un code'}
          isBusy={isLoading}
          onPress={(): void => void sendCode()}
        />
      </AuthPage>
    );
  }

  if (step === 'DONE') {
    return (
      <AuthPage
        title="Nouveau mot de passe"
        description="Il ne reste plus qu’à vous connecter."
        error={null}
        footer={footer}
      >
        <SuccessNotice
          title="Mot de passe modifié"
          description="Vous pouvez vous connecter avec le nouveau."
        />
      </AuthPage>
    );
  }

  return (
    <AuthPage
      title="Nouveau mot de passe"
      description={
        <>
          Si un compte existe avec l’adresse{' '}
          <Text className="font-sans-medium text-neutral-900">{email}</Text>, un
          code vient de partir. Il est valable 15 minutes.
        </>
      }
      error={error}
      footer={footer}
    >
      <CodeField value={code} isDisabled={isLoading} onChange={setCode} />
      <AuthField
        label="Nouveau mot de passe"
        hint={`Au moins ${MIN_PASSWORD_LENGTH} caractères`}
      >
        <PasswordInput
          label="Nouveau mot de passe"
          value={password}
          isNew
          isDisabled={isLoading}
          returnKeyType="next"
          onChangeText={setPassword}
          onSubmit={(): void => confirmationRef.current?.focus()}
        />
      </AuthField>
      <AuthField label="Confirmer le mot de passe">
        <PasswordInput
          ref={confirmationRef}
          label="Confirmer le mot de passe"
          value={confirmation}
          isNew
          isDisabled={isLoading}
          returnKeyType="go"
          onChangeText={setConfirmation}
          onSubmit={(): void => void save()}
        />
      </AuthField>
      <View className="gap-3">
        <Button
          label={isLoading ? 'Enregistrement…' : 'Enregistrer le mot de passe'}
          isBusy={isLoading}
          onPress={(): void => void save()}
        />
        <ResendButton isDisabled={isLoading} onResend={sendCode} />
      </View>
    </AuthPage>
  );
}
