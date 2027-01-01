import Trash2 from 'lucide-react-native/icons/trash-2';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { countProducts, plural } from '@/lib/format';

interface StockSelectionBarProps {
  selectedCount: number;
  onCancel: () => void;
  onRemove: () => void;
}

/** Nombre de produits cochés et actions, visibles pendant le défilement. */
export function StockSelectionBar({
  selectedCount,
  onCancel,
  onRemove,
}: StockSelectionBarProps): ReactElement {
  return (
    <View className="card gap-3 p-4">
      <Text
        accessibilityLiveRegion="polite"
        className="font-sans-medium text-base text-neutral-900"
      >
        {selectedCount > 0
          ? `${countProducts(selectedCount)} ${plural(selectedCount, 'sélectionné', 'sélectionnés')}`
          : 'Sélectionnez les produits à supprimer'}
      </Text>
      <View className="flex-row gap-2">
        <Button
          label="Annuler"
          variant="secondary"
          onPress={onCancel}
          className="flex-1"
        />
        <Button
          label="Supprimer"
          icon={Trash2}
          variant="error"
          isDisabled={selectedCount === 0}
          onPress={onRemove}
          className="flex-1"
        />
      </View>
    </View>
  );
}
