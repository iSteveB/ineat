import { useRouter } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import type { ReactElement } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import logo from '@/assets/images/logo.png';
import { useProfile } from '@/components/profile-provider';
import { UserMenu } from '@/components/user-menu';
import { COLORS } from '@/lib/colors';

/** En-tête de l'app : logo, notifications et compte. */
export function AppHeader(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { unreadCount } = useProfile();

  return (
    <View
      className="border-b border-neutral-200 bg-surface"
      style={{ paddingTop: insets.top }}
    >
      <View className="h-16 flex-row items-center justify-between px-4">
        <Pressable
          accessibilityLabel="InEat, accueil"
          accessibilityRole="link"
          onPress={(): void => router.dismissTo('/')}
        >
          <Image
            source={logo}
            accessibilityIgnoresInvertColors
            resizeMode="contain"
            className="h-10 w-[86px]"
          />
        </Pressable>

        <View className="flex-row items-center gap-1">
          <Pressable
            accessibilityLabel={
              unreadCount > 0
                ? `Notifications, ${unreadCount} non ${unreadCount > 1 ? 'lues' : 'lue'}`
                : 'Notifications'
            }
            accessibilityRole="button"
            onPress={(): void => router.navigate('/notifications')}
            className="size-11 items-center justify-center rounded-md active:bg-neutral-100"
          >
            <Bell size={20} color={COLORS.neutral900} />
            {unreadCount > 0 && (
              <View className="absolute right-1 top-1 size-4 items-center justify-center rounded-full bg-danger-600">
                <Text
                  allowFontScaling={false}
                  className="font-sans-semibold text-[10px] leading-[13px] text-surface"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            )}
          </Pressable>
          <UserMenu />
        </View>
      </View>
    </View>
  );
}
