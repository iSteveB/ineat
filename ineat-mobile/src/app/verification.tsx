import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { AuthPage } from '@/components/auth-page';
import { Button } from '@/components/button';
import { CodeField, ResendButton } from '@/components/code-fields';
import {
  CODE_LENGTH,
  getAuthErrorMessage,
  sendVerificationCode,
  verifyEmail,
} from '@/lib/auth';

export default function VerificationScreen(): ReactElement {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (): Promise<void> => {
    setError(null);
    setIsLoading(true);
    try {
      // En cas de succès, la session s'ouvre et l'app passe à l'accueil.
      await verifyEmail(email, code);
    } catch (verifyError) {
      setError(getAuthErrorMessage(verifyError));
    } finally {
      setIsLoading(false);
    }
  };

  const resend = async (): Promise<boolean> => {
    setError(null);
    try {
      await sendVerificationCode(email);
      setCode('');
      return true;
    } catch (sendError) {
      setError(getAuthErrorMessage(sendError));
      return false;
    }
  };

  return (
    <AuthPage
      title="Vérifiez votre boîte mail"
      description={
        <>
          Nous avons envoyé un code à{' '}
          <Text className="font-sans-medium text-neutral-900">{email}</Text>. Il
          est valable 15 minutes.
        </>
      }
      error={error}
      footer={{
        question: 'Vous avez déjà un compte ?',
        label: 'Se connecter',
        onPress: (): void => router.dismissTo('/login'),
      }}
    >
      <CodeField value={code} isDisabled={isLoading} onChange={setCode} />
      <View className="gap-3">
        <Button
          label={isLoading ? 'Vérification…' : 'Activer mon compte'}
          isBusy={isLoading}
          isDisabled={code.length !== CODE_LENGTH}
          onPress={(): void => void submit()}
        />
        <ResendButton isDisabled={isLoading} onResend={resend} />
      </View>
    </AuthPage>
  );
}
