import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { TextInputInstance } from 'react-native';
import { z } from 'zod';

import { AuthField, AuthInput } from '@/components/auth-field';
import { AuthPage } from '@/components/auth-page';
import { Button } from '@/components/button';
import { PasswordInput } from '@/components/password-input';
import { TextLink } from '@/components/text-link';
import {
  EmailSchema,
  getAuthErrorMessage,
  isEmailUnverified,
  signIn,
} from '@/lib/auth';

const LoginCredentialsSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Indiquez votre mot de passe'),
});

export default function LoginScreen(): ReactElement {
  const router = useRouter();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (): Promise<void> => {
    if (isLoading) return;

    const credentials = LoginCredentialsSchema.safeParse({ email, password });
    if (!credentials.success) {
      setError(credentials.error.issues[0]?.message ?? 'Vérifiez vos réponses');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      await signIn(credentials.data.email, credentials.data.password);
    } catch (signInError) {
      if (isEmailUnverified(signInError)) {
        router.push({
          pathname: '/verification',
          params: { email: credentials.data.email },
        });
      } else {
        setError(getAuthErrorMessage(signInError));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthPage
      title="Connexion"
      description="Retrouvez votre stock et vos dates de péremption."
      error={error}
      footer={{
        question: 'Pas encore de compte ?',
        label: 'Créer un compte',
        onPress: (): void => router.push('/inscription'),
      }}
    >
      <AuthField label="Adresse e-mail">
        <AuthInput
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
        action={
          <TextLink
            label="Mot de passe oublié ?"
            onPress={(): void => router.push('/mot-de-passe-oublie')}
          />
        }
      >
        <PasswordInput
          ref={passwordRef}
          label="Mot de passe"
          value={password}
          isDisabled={isLoading}
          placeholder="Votre mot de passe"
          returnKeyType="go"
          onChangeText={setPassword}
          onSubmit={(): void => void submit()}
        />
      </AuthField>
      <Button
        label={isLoading ? 'Connexion…' : 'Se connecter'}
        isBusy={isLoading}
        onPress={(): void => void submit()}
      />
    </AuthPage>
  );
}
