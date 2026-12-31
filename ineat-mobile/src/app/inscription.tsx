import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { TextInputInstance } from 'react-native';
import { z } from 'zod';

import { AuthField, AuthInput } from '@/components/auth-field';
import { AuthPage } from '@/components/auth-page';
import { Button } from '@/components/button';
import { PasswordInput } from '@/components/password-input';
import {
  EmailSchema,
  getAuthErrorMessage,
  MIN_PASSWORD_LENGTH,
  signUp,
} from '@/lib/auth';

const NewAccountSchema = z
  .object({
    firstName: z.string().trim().min(1, 'Indiquez votre prénom'),
    lastName: z.string().trim().min(1, 'Indiquez votre nom'),
    email: EmailSchema,
    password: z
      .string()
      .min(
        MIN_PASSWORD_LENGTH,
        `Choisissez un mot de passe d’au moins ${MIN_PASSWORD_LENGTH} caractères`,
      ),
    confirmation: z.string(),
  })
  .refine(({ password, confirmation }): boolean => password === confirmation, {
    message: 'Les deux mots de passe sont différents',
  });

export default function SignUpScreen(): ReactElement {
  const router = useRouter();
  const lastNameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmationRef = useRef<TextInputInstance>(null);
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmation, setConfirmation] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (): Promise<void> => {
    if (isLoading) return;

    const account = NewAccountSchema.safeParse({
      firstName,
      lastName,
      email,
      password,
      confirmation,
    });
    if (!account.success) {
      setError(account.error.issues[0]?.message ?? 'Vérifiez vos réponses');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      if (await signUp(account.data)) {
        router.replace({
          pathname: '/verification',
          params: { email: account.data.email },
        });
      }
    } catch (signUpError) {
      setError(getAuthErrorMessage(signUpError));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthPage
      title="Créer un compte"
      description="Gardez un œil sur vos dates de péremption et gaspillez moins."
      error={error}
      footer={{
        question: 'Vous avez déjà un compte ?',
        label: 'Se connecter',
        onPress: (): void => router.dismissTo('/login'),
      }}
    >
      <AuthField label="Prénom">
        <AuthInput
          label="Prénom"
          autoComplete="given-name"
          isDisabled={isLoading}
          onChangeText={setFirstName}
          onSubmitEditing={(): void => lastNameRef.current?.focus()}
          returnKeyType="next"
          textContentType="givenName"
          value={firstName}
        />
      </AuthField>
      <AuthField label="Nom">
        <AuthInput
          ref={lastNameRef}
          label="Nom"
          autoComplete="family-name"
          isDisabled={isLoading}
          onChangeText={setLastName}
          onSubmitEditing={(): void => emailRef.current?.focus()}
          returnKeyType="next"
          textContentType="familyName"
          value={lastName}
        />
      </AuthField>
      <AuthField label="Adresse e-mail">
        <AuthInput
          ref={emailRef}
          label="Adresse e-mail"
          autoComplete="email"
          inputMode="email"
          isDisabled={isLoading}
          onChangeText={setEmail}
          onSubmitEditing={(): void => passwordRef.current?.focus()}
          placeholder="prenom@exemple.fr"
          returnKeyType="next"
          textContentType="username"
          value={email}
        />
      </AuthField>
      <AuthField
        label="Mot de passe"
        hint={`Au moins ${MIN_PASSWORD_LENGTH} caractères`}
      >
        <PasswordInput
          ref={passwordRef}
          label="Mot de passe"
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
          onSubmit={(): void => void submit()}
        />
      </AuthField>
      <Button
        label={isLoading ? 'Création du compte…' : 'Créer mon compte'}
        isBusy={isLoading}
        onPress={(): void => void submit()}
      />
    </AuthPage>
  );
}
