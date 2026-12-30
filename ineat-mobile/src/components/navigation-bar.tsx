import { usePathname, useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import BookOpen from 'lucide-react-native/icons/book-open';
import House from 'lucide-react-native/icons/house';
import Package from 'lucide-react-native/icons/package';
import Plus from 'lucide-react-native/icons/plus';
import Wallet from 'lucide-react-native/icons/wallet';
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { Keyboard, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS } from '@/lib/colors';

interface NavigationEntry {
  label: string;
  href: Href & string;
  icon: LucideIcon;
}

const LEFT_ENTRIES: NavigationEntry[] = [
  { label: 'Accueil', href: '/', icon: House },
  { label: 'Stock', href: '/stock', icon: Package },
];
const RIGHT_ENTRIES: NavigationEntry[] = [
  { label: 'Recettes', href: '/recettes', icon: BookOpen },
  { label: 'Budget', href: '/budget', icon: Wallet },
];

/** Place à garder en bas d'une page, pour que la barre ne cache rien. */
export const useNavigationBarSpace = (): number =>
  Math.max(16, useSafeAreaInsets().bottom) + 96;

/** Barre flottante : quatre destinations et le bouton d'ajout central. */
export function NavigationBar(): ReactElement | null {
  const router = useRouter();
  const pathname: string = usePathname();
  const insets = useSafeAreaInsets();
  const [isKeyboardOpen, setIsKeyboardOpen] = useState<boolean>(false);

  useEffect((): (() => void) => {
    const subscriptions = [
      Keyboard.addListener('keyboardDidShow', (): void =>
        setIsKeyboardOpen(true),
      ),
      Keyboard.addListener('keyboardDidHide', (): void =>
        setIsKeyboardOpen(false),
      ),
    ];
    return (): void =>
      subscriptions.forEach((subscription): void => subscription.remove());
  }, []);

  if (isKeyboardOpen) return null;

  const renderEntry = ({
    label,
    href,
    icon: Icon,
  }: NavigationEntry): ReactElement => {
    const isActive: boolean = pathname === href;
    return (
      <Pressable
        key={href}
        accessibilityLabel={label}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        onPress={(): void => router.navigate(href)}
        className="min-w-16 items-center gap-0.5 rounded-md py-1 active:opacity-60"
      >
        {/* Le fond reste défini hors sélection : sans lui, Android perd l'arrondi
            quand l'onglet devient actif. */}
        <View
          className={`h-7.5 w-13 items-center justify-center rounded-full ${isActive ? 'bg-accent-50' : 'bg-surface'}`}
        >
          <Icon
            size={20}
            color={isActive ? COLORS.accent700 : COLORS.neutral600}
          />
        </View>
        <Text
          maxFontSizeMultiplier={1.2}
          className={`text-xs ${
            isActive
              ? 'font-sans-semibold text-accent-700'
              : 'font-sans-medium text-neutral-600'
          }`}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      className="absolute inset-x-0 bottom-0 px-3"
      pointerEvents="box-none"
      style={{ paddingBottom: Math.max(16, insets.bottom) }}
    >
      <View
        accessibilityRole="tablist"
        className="w-full max-w-md flex-row items-center justify-between self-center rounded-xl border border-neutral-200 bg-surface p-2 shadow-lg"
      >
        {LEFT_ENTRIES.map(renderEntry)}
        <Pressable
          accessibilityLabel="Ajouter un produit"
          accessibilityRole="button"
          onPress={(): void => router.push('/ajouter')}
          className="-mt-7 size-14 items-center justify-center rounded-lg bg-accent-600 shadow-md active:bg-accent-700"
        >
          <Plus size={24} color={COLORS.surface} />
        </Pressable>
        {RIGHT_ENTRIES.map(renderEntry)}
      </View>
    </View>
  );
}
