import { useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import icon from '@/assets/images/icon.png';
import { authClient } from '@/lib/auth-client';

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
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-canvas">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow justify-center gap-8 px-6"
        contentContainerStyle={{
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <View className="items-center gap-4">
          <Image
            source={icon}
            accessibilityIgnoresInvertColors
            accessibilityLabel="InEat"
            className="size-20 rounded-xl"
          />
          <View className="items-center gap-1">
            <Text
              accessibilityRole="header"
              className="font-sans-bold text-3xl text-neutral-900"
            >
              Connexion
            </Text>
            <Text className="text-center font-sans text-base text-neutral-600">
              Retrouvez votre stock et vos dates de péremption.
            </Text>
          </View>
        </View>

        <View className="gap-4">
          {error !== null && (
            <View
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              className="rounded-md bg-danger-50 p-3"
            >
              <Text className="font-sans text-base text-danger-700">
                {error}
              </Text>
            </View>
          )}

          <View className="gap-2">
            <Text className="font-sans-medium text-base text-neutral-900">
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
              className="h-12 rounded-md border border-neutral-400 bg-surface px-3 font-sans text-base text-neutral-900 focus:border-accent-700"
            />
          </View>

          <View className="gap-2">
            <Text className="font-sans-medium text-base text-neutral-900">
              Mot de passe
            </Text>
            <View className="flex-row items-center rounded-md border border-neutral-400 bg-surface">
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
                className="h-12 flex-1 px-3 font-sans text-base text-neutral-900"
              />
              <Pressable
                accessibilityLabel={
                  isPasswordVisible
                    ? 'Masquer le mot de passe'
                    : 'Afficher le mot de passe'
                }
                accessibilityRole="button"
                onPress={(): void => setIsPasswordVisible(!isPasswordVisible)}
                className="h-12 justify-center px-3"
              >
                <Text className="font-sans-medium text-sm text-accent-700">
                  {isPasswordVisible ? 'Masquer' : 'Afficher'}
                </Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: isLoading, disabled: isLoading }}
            disabled={isLoading}
            onPress={handleSubmit}
            className="h-12 flex-row items-center justify-center gap-2 rounded-md bg-accent-600 active:bg-accent-800 disabled:opacity-50"
          >
            {isLoading && <ActivityIndicator color="#ffffff" />}
            <Text className="font-sans-medium text-base text-surface">
              {isLoading ? 'Connexion…' : 'Se connecter'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
