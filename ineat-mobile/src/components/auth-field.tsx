import type { ReactElement, ReactNode, Ref } from 'react';
import { Text, TextInput, View } from 'react-native';
import type { TextInputInstance, TextInputProps } from 'react-native';

interface AuthFieldProps {
  label: string;
  /** Lien à droite du libellé. */
  action?: ReactNode;
  hint?: string;
  children: ReactNode;
}

export function AuthField({
  label,
  action,
  hint,
  children,
}: AuthFieldProps): ReactElement {
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="font-sans-medium text-sm text-neutral-900">
          {label}
        </Text>
        {action}
      </View>
      {children}
      {hint !== undefined && (
        <Text className="font-sans text-sm text-neutral-600">{hint}</Text>
      )}
    </View>
  );
}

interface AuthInputProps extends Pick<
  TextInputProps,
  | 'autoComplete'
  | 'autoFocus'
  | 'inputMode'
  | 'onChangeText'
  | 'onSubmitEditing'
  | 'placeholder'
  | 'returnKeyType'
  | 'textContentType'
> {
  label: string;
  value: string;
  isDisabled: boolean;
  ref?: Ref<TextInputInstance>;
}

export function AuthInput({
  label,
  isDisabled,
  inputMode,
  returnKeyType,
  ...props
}: AuthInputProps): ReactElement {
  return (
    <TextInput
      {...props}
      accessibilityLabel={label}
      autoCapitalize={inputMode === undefined ? 'words' : 'none'}
      autoCorrect={false}
      editable={!isDisabled}
      inputMode={inputMode}
      placeholderTextColorClassName="accent-neutral-500"
      returnKeyType={returnKeyType}
      submitBehavior={returnKeyType === 'next' ? 'submit' : undefined}
      className="h-11 rounded-md border border-neutral-400 bg-surface px-3 font-sans text-base text-neutral-900 shadow-xs focus:border-accent-700"
    />
  );
}
