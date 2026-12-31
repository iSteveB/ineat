import X from 'lucide-react-native/icons/x';
import type { ReactElement, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { useBottomInset } from '@/lib/use-keyboard';

interface EditorModalProps {
  title: string;
  error: string | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: () => void;
  saveLabel?: string;
  savingLabel?: string;
  children: ReactNode;
}

/** Fiche de modification en plein écran, avec son bouton toujours visible. */
export function EditorModal({
  title,
  error,
  isSaving,
  onClose,
  onSave,
  saveLabel = 'Enregistrer',
  savingLabel = 'Enregistrement…',
  children,
}: EditorModalProps): ReactElement {
  const insets = useSafeAreaInsets();
  const bottomInset: number = useBottomInset();

  return (
    <Modal
      animationType="slide"
      navigationBarTranslucent
      onRequestClose={(): void => {
        if (!isSaving) onClose();
      }}
      statusBarTranslucent
    >
      {/* Cette vue impose sa propre marge basse : celles de l'écran vont dedans. */}
      <KeyboardAvoidingView behavior="padding" className="flex-1 bg-canvas">
        <View
          className="flex-1"
          style={{ paddingTop: insets.top, paddingBottom: bottomInset }}
        >
          <View className="flex-row items-center justify-between gap-3 border-b border-neutral-200 bg-surface px-4 py-2">
            <Text
              accessibilityRole="header"
              className="type-h2 flex-1 text-neutral-900"
            >
              {title}
            </Text>
            <Button
              label="Annuler"
              icon={X}
              variant="ghost"
              isIconOnly
              isDisabled={isSaving}
              onPress={onClose}
              className="-mr-2"
            />
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-5 p-4"
          >
            {children}
          </ScrollView>

          <View className="gap-3 border-t border-neutral-200 bg-surface px-4 py-3">
            {error !== null && <ErrorNotice message={error} />}
            <Button
              label={isSaving ? savingLabel : saveLabel}
              isBusy={isSaving}
              onPress={onSave}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
