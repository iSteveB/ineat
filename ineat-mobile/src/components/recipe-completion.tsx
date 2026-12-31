import Square from 'lucide-react-native/icons/square';
import SquareCheck from 'lucide-react-native/icons/square-check';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { EditorModal } from '@/components/editor-modal';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import type { UsedItem } from '@/lib/recipes';

interface RecipeCompletionProps {
  items: UsedItem[];
  onClose: () => void;
  onConfirm: (inventoryItemIds: string[]) => Promise<void>;
}

/** Choix des produits à retirer du stock une fois la recette cuisinée. */
export function RecipeCompletion({
  items,
  onClose,
  onConfirm,
}: RecipeCompletionProps): ReactElement {
  const allIds: string[] = items.map(
    ({ inventoryItemId }: UsedItem): string => inventoryItemId,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(allIds);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async (): Promise<void> => {
    setIsSaving(true);
    setError(null);
    try {
      await onConfirm(selectedIds);
    } catch (confirmError) {
      setError(getErrorMessage(confirmError));
      setIsSaving(false);
    }
  };

  const toggle = (id: string): void =>
    setSelectedIds(
      selectedIds.includes(id)
        ? selectedIds.filter((other: string): boolean => other !== id)
        : [...selectedIds, id],
    );

  return (
    <EditorModal
      title="Recette terminée ?"
      error={error}
      isSaving={isSaving}
      onClose={onClose}
      onSave={(): void => void confirm()}
      saveLabel="Confirmer"
      savingLabel="Mise à jour du stock…"
    >
      <Text className="font-sans text-base text-neutral-700">
        Cochez les produits utilisés : ils seront retirés de votre stock. Les
        basiques et les ingrédients achetés en plus ne changent pas.
      </Text>
      {items.length === 0 ? (
        <Text className="font-sans text-sm text-neutral-600">
          Aucun produit ne sera retiré de votre stock.
        </Text>
      ) : (
        <>
          <View className="flex-row flex-wrap gap-2">
            <Button
              label="Tout retirer"
              variant="secondary"
              size="sm"
              isDisabled={isSaving}
              onPress={(): void => setSelectedIds(allIds)}
            />
            <Button
              label="Tout conserver"
              variant="secondary"
              size="sm"
              isDisabled={isSaving}
              onPress={(): void => setSelectedIds([])}
            />
          </View>
          <View className="gap-2">
            {items.map(({ inventoryItemId, name }: UsedItem): ReactElement => {
              const isSelected: boolean = selectedIds.includes(inventoryItemId);
              const Icon = isSelected ? SquareCheck : Square;
              return (
                <Pressable
                  key={inventoryItemId}
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: isSelected,
                    disabled: isSaving,
                  }}
                  disabled={isSaving}
                  onPress={(): void => toggle(inventoryItemId)}
                  className="min-h-12 flex-row items-center gap-3 rounded-md bg-surface px-3 py-2 active:bg-neutral-100"
                >
                  <Icon
                    size={20}
                    color={isSelected ? COLORS.accent600 : COLORS.neutral600}
                  />
                  <Text className="flex-1 font-sans text-base text-neutral-900">
                    Retirer {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </EditorModal>
  );
}
