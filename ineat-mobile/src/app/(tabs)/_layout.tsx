import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps, ReactElement } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type IconName = ComponentProps<typeof Feather>['name'];

interface TabIconProps {
  focused: boolean;
}

// La hauteur par défaut coupe le bas des libellés en Outfit.
const TAB_BAR_HEIGHT = 60;
const ACTIVE_COLOR = '#17633d';
const INACTIVE_COLOR = '#4e5953';

const renderIcon = (name: IconName): ((props: TabIconProps) => ReactElement) =>
  function TabIcon({ focused }: TabIconProps): ReactElement {
    return (
      <Feather
        name={name}
        size={22}
        color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
      />
    );
  };

export default function TabsLayout(): ReactElement {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: ACTIVE_COLOR,
        tabBarInactiveTintColor: INACTIVE_COLOR,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontFamily: 'Outfit_500Medium', fontSize: 12 },
        tabBarStyle: {
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingTop: 4,
          paddingBottom: insets.bottom + 4,
          backgroundColor: '#ffffff',
          borderTopColor: '#d5ddd8',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Accueil', tabBarIcon: renderIcon('home') }}
      />
      <Tabs.Screen
        name="stock"
        options={{ title: 'Stock', tabBarIcon: renderIcon('package') }}
      />
      <Tabs.Screen
        name="courses"
        options={{ title: 'Courses', tabBarIcon: renderIcon('shopping-bag') }}
      />
    </Tabs>
  );
}
