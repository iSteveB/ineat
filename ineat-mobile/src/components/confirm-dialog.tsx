import type { ReactElement } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busyLabel: string;
  isBusy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Demande un accord avant une action définitive. */
export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  busyLabel,
  isBusy,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps): ReactElement {
  const cancel = (): void => {
    if (!isBusy) onCancel();
  };

  return (
    <Modal
      animationType="fade"
      navigationBarTranslucent
      onRequestClose={cancel}
      statusBarTranslucent
      transparent
      visible={isOpen}
    >
      <View className="flex-1 justify-center bg-neutral-900/40 px-4">
        <Pressable
          accessibilityLabel="Fermer"
          accessibilityRole="button"
          onPress={cancel}
          className="absolute inset-0"
        />
        <View
          accessibilityViewIsModal
          className="gap-5 rounded-lg border border-neutral-200 bg-surface p-6 shadow-lg"
        >
          <View className="gap-2">
            <Text
              accessibilityRole="header"
              className="type-h2 text-neutral-900"
            >
              {title}
            </Text>
            <Text className="font-sans text-base text-neutral-700">
              {description}
            </Text>
          </View>
          {error !== null && <ErrorNotice message={error} />}
          <View className="gap-3">
            <Button
              label={isBusy ? busyLabel : confirmLabel}
              variant="error"
              isBusy={isBusy}
              onPress={onConfirm}
            />
            <Button
              label="Annuler"
              variant="secondary"
              isDisabled={isBusy}
              onPress={cancel}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
