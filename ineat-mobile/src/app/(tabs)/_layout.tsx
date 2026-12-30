import { Tabs } from 'expo-router/js-tabs';
import type { ReactElement } from 'react';

import { AppHeader } from '@/components/app-header';
import { NavigationBar } from '@/components/navigation-bar';

export default function TabsLayout(): ReactElement {
  return (
    <Tabs
      screenOptions={{ header: (): ReactElement => <AppHeader /> }}
      tabBar={(): ReactElement => <NavigationBar />}
    >
      <Tabs.Screen name="index" options={{ title: 'Accueil' }} />
      <Tabs.Screen name="stock" options={{ title: 'Stock' }} />
      <Tabs.Screen name="recettes" options={{ title: 'Recettes' }} />
      <Tabs.Screen name="budget" options={{ title: 'Budget' }} />
    </Tabs>
  );
}
