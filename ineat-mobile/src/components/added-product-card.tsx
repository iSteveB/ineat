import { useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import type { AddedItem } from '@/lib/add-product';
import { COLORS } from '@/lib/colors';
import { formatFullDate } from '@/lib/format';

interface AddedProductCardProps {
  item: AddedItem;
  /** Bouton pour enchaîner avec un autre produit. */
  nextLabel: string;
  nextIcon: LucideIcon;
  onNext: () => void;
}

/** Confirmation après l'ajout d'un produit au stock. */
export function AddedProductCard({
  item,
  nextLabel,
  nextIcon,
  onNext,
}: AddedProductCardProps): ReactElement {
  const router = useRouter();
  return (
    <View className="card gap-5 p-6">
      <View className="items-center gap-2">
        <View className="mb-2 size-14 items-center justify-center rounded-lg bg-accent-50">
          <CircleCheck size={28} color={COLORS.accent700} />
        </View>
        <Text
          accessibilityRole="header"
          className="type-h2 text-center text-neutral-900"
        >
          Produit ajouté !
        </Text>
        <Text className="text-center font-sans text-base text-neutral-700">
          {`${item.name} a rejoint votre stock.`}
        </Text>
        {item.expiryDate !== null && (
          <Text className="text-center font-sans text-sm text-neutral-600">
            {`Péremption${item.isExpiryEstimated ? ' estimée' : ''} : ${formatFullDate(item.expiryDate)}`}
          </Text>
        )}
      </View>
      <View className="gap-2">
        <Button label={nextLabel} icon={nextIcon} onPress={onNext} />
        <Button
          label="Voir mon stock"
          variant="secondary"
          onPress={(): void => router.dismissTo('/stock')}
        />
      </View>
    </View>
  );
}
