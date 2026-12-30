import type { ReactElement, ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface EditorModalProps {
  title: string;
  error: string | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: () => void;
  children: ReactNode;
}

/** Fiche de modification en plein écran, avec « Enregistrer » toujours visible. */
export function EditorModal({
  title,
  error,
  isSaving,
  onClose,
  onSave,
  children,
}: EditorModalProps): ReactElement {
  const insets = useSafeAreaInsets();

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
          style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
        >
          <View className="h-12 flex-row items-center px-3">
            <Pressable
              accessibilityRole="button"
              disabled={isSaving}
              onPress={onClose}
              className="h-12 justify-center px-3"
            >
              <Text className="font-sans-medium text-base text-accent-700">
                Annuler
              </Text>
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-6 px-6 pb-6"
          >
            <Text
              accessibilityRole="header"
              className="font-sans-bold text-3xl text-neutral-900"
            >
              {title}
            </Text>
            {children}
          </ScrollView>

          <View className="gap-3 border-t border-neutral-200 bg-surface px-6 py-3">
            {error !== null && (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                className="rounded-md bg-danger-50 p-3"
              >
                <Text className="font-sans text-base text-danger-700">
                  {error}
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isSaving, disabled: isSaving }}
              disabled={isSaving}
              onPress={onSave}
              className="h-12 flex-row items-center justify-center gap-2 rounded-md bg-accent-600 active:bg-accent-800 disabled:opacity-50"
            >
              {isSaving && <ActivityIndicator color="#ffffff" />}
              <Text className="font-sans-medium text-base text-surface">
                {isSaving ? 'Enregistrement…' : 'Enregistrer'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
