import type { LucideIcon } from 'lucide-react-native';
import Bell from 'lucide-react-native/icons/bell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import LogOut from 'lucide-react-native/icons/log-out';
import Shield from 'lucide-react-native/icons/shield';
import User from 'lucide-react-native/icons/user';
import Utensils from 'lucide-react-native/icons/utensils';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import type { ReactElement } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { useProfile } from '@/components/profile-provider';
import { COLORS } from '@/lib/colors';
import { getInitials } from '@/lib/profile';
import type { Profile } from '@/lib/profile';
import { useSignOut } from '@/lib/use-sign-out';

interface MenuItem {
  title: string;
  description: string;
  icon: LucideIcon;
  href: Href;
}

const ACCOUNT_ITEMS: MenuItem[] = [
  {
    title: 'Informations personnelles',
    description: 'Nom, adresse e-mail, habitudes',
    icon: User,
    href: '/profil/informations',
  },
  {
    title: 'Restrictions alimentaires',
    description: 'Allergies, régimes alimentaires',
    icon: Utensils,
    href: '/profil/restrictions',
  },
];

const APP_ITEMS: MenuItem[] = [
  {
    title: 'Notifications',
    description: 'Alertes de péremption, e-mails, rappels',
    icon: Bell,
    href: '/parametres/notifications',
  },
  {
    title: 'Sécurité et confidentialité',
    description: 'Mot de passe, suppression du compte',
    icon: Shield,
    href: '/parametres/securite',
  },
];

function AccountCard({ profile }: { profile: Profile }): ReactElement {
  const name: string = `${profile.firstName} ${profile.lastName}`.trim();
  const isPremium: boolean = profile.effectivePlan === 'PREMIUM';
  return (
    <View className="card flex-row items-center gap-4 p-4">
      <View className="size-14 items-center justify-center overflow-hidden rounded-full bg-brand-100">
        {profile.avatarUrl ? (
          <Image
            source={{ uri: profile.avatarUrl }}
            accessibilityIgnoresInvertColors
            className="size-full"
          />
        ) : (
          <Text
            allowFontScaling={false}
            className="font-sans-semibold text-lg text-brand-800"
          >
            {getInitials(name)}
          </Text>
        )}
      </View>
      <View className="flex-1">
        <Text className="font-sans-semibold text-base text-neutral-900">
          {name}
        </Text>
        <Text numberOfLines={1} className="font-sans text-sm text-neutral-600">
          {profile.email}
        </Text>
      </View>
      <Badge
        label={isPremium ? 'Premium' : 'Gratuit'}
        variant={isPremium ? 'premium' : 'secondary'}
      />
    </View>
  );
}

function MenuGroup({
  title,
  items,
}: {
  title: string;
  items: MenuItem[];
}): ReactElement {
  const router = useRouter();
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="type-h2 text-neutral-900">
        {title}
      </Text>
      <View className="card overflow-hidden">
        {items.map(
          (
            { title: itemTitle, description, icon: Icon, href }: MenuItem,
            index: number,
          ): ReactElement => (
            <Pressable
              key={itemTitle}
              accessible
              accessibilityLabel={`${itemTitle} : ${description}`}
              accessibilityRole="link"
              onPress={(): void => router.push(href)}
              className={`flex-row items-center gap-4 bg-surface px-4 py-3.5 active:bg-neutral-50 ${
                index === 0 ? '' : 'border-t border-neutral-200'
              }`}
            >
              <View className="size-10 items-center justify-center rounded-md bg-accent-50">
                <Icon size={20} color={COLORS.accent800} />
              </View>
              <View className="flex-1">
                <Text className="font-sans-medium text-base text-neutral-900">
                  {itemTitle}
                </Text>
                <Text className="font-sans text-sm text-neutral-600">
                  {description}
                </Text>
              </View>
              <ChevronRight size={20} color={COLORS.neutral500} />
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}

export default function SettingsScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const { profile } = useProfile();
  const { isSigningOut, error, signOut } = useSignOut();

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="gap-6 p-4"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
    >
      <View className="gap-4">
        <BackLink label="Retour" />
        <Text accessibilityRole="header" className="type-h1 text-neutral-900">
          Paramètres
        </Text>
        {profile !== null && <AccountCard profile={profile} />}
      </View>
      <MenuGroup title="Mon compte" items={ACCOUNT_ITEMS} />
      <MenuGroup title="Application" items={APP_ITEMS} />
      <View className="gap-3">
        {error !== null && <ErrorNotice message={error} />}
        <Button
          label={isSigningOut ? 'Déconnexion…' : 'Se déconnecter'}
          icon={LogOut}
          variant="secondary"
          isBusy={isSigningOut}
          onPress={(): void => void signOut()}
        />
      </View>
    </ScrollView>
  );
}
