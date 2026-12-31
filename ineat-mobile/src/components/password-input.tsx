import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import { useState } from 'react';
import type { ReactElement, Ref } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import type { TextInputInstance } from 'react-native';

import { COLORS } from '@/lib/colors';

interface PasswordInputProps {
  /** Lu à voix haute ; le libellé visible est à poser au-dessus. */
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  isNew?: boolean;
  isDisabled?: boolean;
  placeholder?: string;
  returnKeyType?: 'next' | 'go';
  onSubmit?: () => void;
  ref?: Ref<TextInputInstance>;
}

/** Saisie d'un mot de passe, avec le bouton pour l'afficher. */
export function PasswordInput({
  label,
  value,
  onChangeText,
  isNew = false,
  isDisabled = false,
  placeholder,
  returnKeyType,
  onSubmit,
  ref,
}: PasswordInputProps): ReactElement {
  const [isVisible, setIsVisible] = useState<boolean>(false);

  return (
    <View className="flex-row items-center rounded-md border border-neutral-400 bg-surface shadow-xs">
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoComplete={isNew ? 'new-password' : 'current-password'}
        autoCorrect={false}
        editable={!isDisabled}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColorClassName="accent-neutral-500"
        returnKeyType={returnKeyType}
        secureTextEntry={!isVisible}
        submitBehavior={returnKeyType === 'next' ? 'submit' : undefined}
        textContentType={isNew ? 'newPassword' : 'password'}
        value={value}
        className="h-11 flex-1 px-3 font-sans text-base text-neutral-900"
      />
      <Pressable
        accessibilityLabel={
          isVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
        }
        accessibilityRole="button"
        onPress={(): void => setIsVisible(!isVisible)}
        className="size-11 items-center justify-center"
      >
        {isVisible ? (
          <EyeOff size={20} color={COLORS.neutral600} />
        ) : (
          <Eye size={20} color={COLORS.neutral600} />
        )}
      </Pressable>
    </View>
  );
}
