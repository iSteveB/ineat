import type { LucideIcon } from 'lucide-react-native';
import Bell from 'lucide-react-native/icons/bell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CreditCard from 'lucide-react-native/icons/credit-card';
import FileDown from 'lucide-react-native/icons/file-down';
import LogOut from 'lucide-react-native/icons/log-out';
import Shield from 'lucide-react-native/icons/shield';
import User from 'lucide-react-native/icons/user';
import Utensils from 'lucide-react-native/icons/utensils';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import type { ReactElement } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { COLORS } from '@/lib/colors';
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
  {
    title: 'Abonnement',
    description: 'Formule, quotas et Premium',
    icon: CreditCard,
    href: '/parametres/abonnement',
  },
];

const APP_ITEMS: MenuItem[] = [
  {
    title: 'Factures drive',
    description: 'Compte Carrefour, recherche automatique',
    icon: FileDown,
    href: '/parametres/carrefour',
  },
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
