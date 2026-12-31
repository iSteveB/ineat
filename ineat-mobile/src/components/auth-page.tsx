import { useEffect, useRef } from 'react';
import type { ComponentRef, ReactElement, ReactNode } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import logo from '@/assets/images/logo.png';
import { ErrorNotice } from '@/components/error-notice';
import { KeyboardSpace } from '@/components/keyboard-space';
import { TextLink } from '@/components/text-link';
import { useBottomInset } from '@/lib/use-keyboard';

interface AuthPageProps {
  title: string;
  description: ReactNode;
  error: string | null;
  /** Lien sous le formulaire, précédé d'une question si besoin. */
  footer: { question?: string; label: string; onPress: () => void };
  children: ReactNode;
}

/** Page d'accès au compte : le logo, puis une carte avec son formulaire. */
export function AuthPage({
  title,
  description,
  error,
  footer,
  children,
}: AuthPageProps): ReactElement {
  const insets = useSafeAreaInsets();
  const bottomInset: number = useBottomInset();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // L'erreur est en haut : le bouton d'un long formulaire en est loin.
  useEffect((): void => {
    if (error !== null) scrollRef.current?.scrollTo({ y: 0 });
  }, [error]);

  return (
    <KeyboardSpace>
      <ScrollView
        ref={scrollRef}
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
              {title}
            </Text>
            <Text className="font-sans text-sm text-neutral-600">
              {description}
            </Text>
          </View>
          {error !== null && <ErrorNotice message={error} />}
          {children}
          <View className="flex-row flex-wrap items-center justify-center gap-1 pt-2">
            {footer.question !== undefined && (
              <Text className="font-sans text-sm text-neutral-600">
                {footer.question}
              </Text>
            )}
            <TextLink label={footer.label} onPress={footer.onPress} />
          </View>
        </View>
      </ScrollView>
    </KeyboardSpace>
  );
}
