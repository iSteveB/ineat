import CircleHelp from 'lucide-react-native/icons/circle-question-mark';
import LogOut from 'lucide-react-native/icons/log-out';
import Settings from 'lucide-react-native/icons/settings';
import User from 'lucide-react-native/icons/user';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { useProfile } from '@/components/profile-provider';
import { authClient } from '@/lib/auth-client';
import { COLORS } from '@/lib/colors';
import { useSignOut } from '@/lib/use-sign-out';

/** Avatar de l'en-tête, qui ouvre le menu du compte. */
export function UserMenu(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const { data: session } = authClient.useSession();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const { isSigningOut, error, clearError, signOut } = useSignOut();

  // La session enregistrée suffit en attendant le profil.
  const name: string =
    profile === null
      ? (session?.user.name ?? '')
      : `${profile.firstName} ${profile.lastName}`.trim();
  const email: string = profile?.email ?? session?.user.email ?? '';

  const openPage = (href: Href): void => {
    setIsOpen(false);
    router.navigate(href);
  };

  return (
    <>
      <Pressable
        accessibilityLabel="Mon compte"
        accessibilityRole="button"
        hitSlop={6}
        onPress={(): void => {
          clearError();
          setIsOpen(true);
        }}
        className="size-8 active:opacity-60"
      >
        <Avatar
          name={name}
          url={profile?.avatarUrl}
          className="size-full bg-neutral-100"
          initialsClassName="font-sans-medium text-base text-neutral-900"
        />
      </Pressable>

      <Modal
        animationType="fade"
        navigationBarTranslucent
        onRequestClose={(): void => setIsOpen(false)}
        statusBarTranslucent
        transparent
        visible={isOpen}
      >
        <View className="flex-1 items-end px-4">
          <Pressable
            accessibilityLabel="Fermer le menu"
            accessibilityRole="button"
            onPress={(): void => setIsOpen(false)}
            className="absolute inset-0"
          />
          <View
            className="w-56 rounded-md border border-neutral-200 bg-surface p-1 shadow-lg"
            style={{ marginTop: insets.top + 56 }}
          >
            <View className="gap-1 border-b border-neutral-200 px-2 pb-2.5 pt-1.5">
              <Text className="font-sans-medium text-sm text-neutral-900">
                {name}
              </Text>
              <Text
                numberOfLines={1}
                className="font-sans text-xs text-neutral-600"
              >
                {email}
              </Text>
            </View>
            <Pressable
              accessibilityRole="link"
              onPress={(): void => openPage('/profil')}
              className="mt-1 h-11 flex-row items-center gap-2 rounded-sm px-2 active:bg-neutral-50"
            >
              <User size={16} color={COLORS.neutral900} />
              <Text className="font-sans text-sm text-neutral-900">Profil</Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              onPress={(): void => openPage('/parametres')}
              className="h-11 flex-row items-center gap-2 rounded-sm px-2 active:bg-neutral-50"
            >
              <Settings size={16} color={COLORS.neutral900} />
              <Text className="font-sans text-sm text-neutral-900">
                Paramètres
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              onPress={(): void => openPage('/aide')}
              className="h-11 flex-row items-center gap-2 rounded-sm px-2 active:bg-neutral-50"
            >
              <CircleHelp size={16} color={COLORS.neutral900} />
              <Text className="font-sans text-sm text-neutral-900">
                Aide et contact
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                busy: isSigningOut,
                disabled: isSigningOut,
              }}
              disabled={isSigningOut}
              onPress={(): void =>
                void signOut().then((isSignedOut: boolean): void => {
                  if (isSignedOut) setIsOpen(false);
                })
              }
              className="h-11 flex-row items-center gap-2 rounded-sm px-2 active:bg-neutral-50 disabled:opacity-50"
            >
              <LogOut size={16} color={COLORS.danger700} />
              <Text className="font-sans text-sm text-danger-700">
                {isSigningOut ? 'Déconnexion…' : 'Se déconnecter'}
              </Text>
            </Pressable>
            {error !== null && (
              <Text
                accessibilityLiveRegion="polite"
                className="px-2 pb-2 font-sans text-sm text-danger-700"
              >
                {error}
              </Text>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}
