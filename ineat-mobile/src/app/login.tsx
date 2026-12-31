import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import logo from '@/assets/images/logo.png';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { authClient } from '@/lib/auth-client';
import { COLORS } from '@/lib/colors';
import { useBottomInset } from '@/lib/use-keyboard';
import { KeyboardSpace } from '@/components/keyboard-space';

const LoginCredentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Indiquez une adresse e-mail valide, par exemple prenom@exemple.fr'),
  password: z.string().min(1, 'Indiquez votre mot de passe'),
});

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Adresse e-mail ou mot de passe incorrect',
  EMAIL_NOT_VERIFIED:
    'Confirmez votre adresse e-mail pour continuer : le lien vous attend dans votre boîte mail.',
};
const DEFAULT_ERROR = 'Connexion impossible. Réessayez dans un instant.';
const NETWORK_ERROR =
  'Impossible de joindre InEat. Vérifiez votre connexion internet.';

export default function LoginScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const bottomInset: number = useBottomInset();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isPasswordVisible, setIsPasswordVisible] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (): Promise<void> => {
    if (isLoading) return;

    const credentials = LoginCredentialsSchema.safeParse({ email, password });
    if (!credentials.success) {
      setError(credentials.error.issues[0]?.message ?? DEFAULT_ERROR);
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      // En cas de succès, la session change et l'app ouvre l'accueil.
      const { error: signInError } = await authClient.signIn.email(
        credentials.data,
      );
      if (signInError) {
        setError(ERROR_MESSAGES[signInError.code ?? ''] ?? DEFAULT_ERROR);
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow justify-center gap-8 px-4"
        contentContainerStyle={{
          paddingTop: insets.top + 24,
          paddingBottom: bottomInset + 24,
        }}
      >
        <Image
          source={logo}
          accessibilityIgnoresInvertColors
          accessibilityLabel="InEat"
          className="h-[48px] w-[103px] self-center"
        />

        <View className="card gap-4 p-6">
          <View>
            <Text
              accessibilityRole="header"
              className="type-h1 text-neutral-900"
            >
              Connexion
            </Text>
            <Text className="font-sans text-sm text-neutral-600">
              Retrouvez votre stock et vos dates de péremption.
            </Text>
          </View>

          {error !== null && <ErrorNotice message={error} />}

          <View className="gap-2">
            <Text className="font-sans-medium text-sm text-neutral-900">
              Adresse e-mail
            </Text>
            <TextInput
              accessibilityLabel="Adresse e-mail"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={!isLoading}
              inputMode="email"
              onChangeText={setEmail}
              onSubmitEditing={(): void => passwordRef.current?.focus()}
              placeholder="prenom@exemple.fr"
              placeholderTextColorClassName="accent-neutral-500"
              returnKeyType="next"
              submitBehavior="submit"
              textContentType="username"
              value={email}
              className="h-11 rounded-md border border-neutral-400 bg-surface px-3 shadow-xs font-sans text-base text-neutral-900 focus:border-accent-700"
            />
          </View>

          <View className="gap-2">
            <Text className="font-sans-medium text-sm text-neutral-900">
              Mot de passe
            </Text>
            <View className="flex-row items-center rounded-md border border-neutral-400 bg-surface shadow-xs">
              <TextInput
                ref={passwordRef}
                accessibilityLabel="Mot de passe"
                autoCapitalize="none"
                autoComplete="current-password"
                autoCorrect={false}
                editable={!isLoading}
                onChangeText={setPassword}
                onSubmitEditing={handleSubmit}
                placeholder="Votre mot de passe"
                placeholderTextColorClassName="accent-neutral-500"
                returnKeyType="go"
                secureTextEntry={!isPasswordVisible}
                textContentType="password"
                value={password}
                className="h-11 flex-1 px-3 font-sans text-base text-neutral-900"
              />
              <Pressable
                accessibilityLabel={
                  isPasswordVisible
                    ? 'Masquer le mot de passe'
                    : 'Afficher le mot de passe'
                }
                accessibilityRole="button"
                onPress={(): void => setIsPasswordVisible(!isPasswordVisible)}
                className="size-11 items-center justify-center"
              >
                {isPasswordVisible ? (
                  <EyeOff size={20} color={COLORS.neutral600} />
                ) : (
                  <Eye size={20} color={COLORS.neutral600} />
                )}
              </Pressable>
            </View>
          </View>

          <Button
            label={isLoading ? 'Connexion…' : 'Se connecter'}
            isBusy={isLoading}
            onPress={(): void => void handleSubmit()}
          />
        </View>
      </ScrollView>
    </KeyboardSpace>
  );
}
