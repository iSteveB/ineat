import ChefHat from 'lucide-react-native/icons/chef-hat';
import type { ReactElement } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { useNavigationBarSpace } from '@/components/navigation-bar';

export default function RecipesScreen(): ReactElement {
  const bottomSpace: number = useNavigationBarSpace();

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="gap-4 p-4"
      contentContainerStyle={{ paddingBottom: bottomSpace }}
    >
      <View>
        <Text accessibilityRole="header" className="type-h1 text-neutral-900">
          Recettes
        </Text>
        <Text className="font-sans text-sm text-neutral-600">
          Des idées de repas avec ce que vous avez déjà.
        </Text>
      </View>
      <EmptyState
        icon={ChefHat}
        title="Bientôt dans l’app"
        description="En attendant, retrouvez vos recettes sur le site InEat."
      />
    </ScrollView>
  );
}
