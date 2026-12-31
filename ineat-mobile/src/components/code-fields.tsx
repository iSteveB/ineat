import { useState } from 'react';
import type { ReactElement } from 'react';

import { AuthField, AuthInput } from '@/components/auth-field';
import { Button } from '@/components/button';
import { CODE_LENGTH, RESEND_DELAY_S } from '@/lib/auth';
import { useCountdown } from '@/lib/use-countdown';

interface CodeFieldProps {
  value: string;
  isDisabled: boolean;
  onChange: (code: string) => void;
}

/** Le code reçu par e-mail. */
export function CodeField({
  value,
  isDisabled,
  onChange,
}: CodeFieldProps): ReactElement {
  return (
    <AuthField
      label="Code reçu par e-mail"
      hint="Rien reçu ? Regardez aussi dans vos courriers indésirables."
    >
      <AuthInput
        label="Code reçu par e-mail"
        autoComplete="one-time-code"
        autoFocus
        inputMode="numeric"
        isDisabled={isDisabled}
        onChangeText={(text: string): void =>
          onChange(text.replace(/\D/g, '').slice(0, CODE_LENGTH))
        }
        textContentType="oneTimeCode"
        value={value}
      />
    </AuthField>
  );
}

interface ResendButtonProps {
  isDisabled: boolean;
  /** Vrai si un nouveau code est parti. */
  onResend: () => Promise<boolean>;
}

/** Renvoie un code, après une minute d'attente. */
export function ResendButton({
  isDisabled,
  onResend,
}: ResendButtonProps): ReactElement {
  const { seconds, restart } = useCountdown(RESEND_DELAY_S, true);
  const [isSending, setIsSending] = useState<boolean>(false);

  const resend = async (): Promise<void> => {
    setIsSending(true);
    if (await onResend()) restart();
    setIsSending(false);
  };

  return (
    <Button
      label={
        isSending
          ? 'Envoi…'
          : seconds > 0
            ? `Renvoyer dans ${seconds} s`
            : 'Renvoyer un code'
      }
      variant="secondary"
      isBusy={isSending}
      isDisabled={isDisabled || seconds > 0}
      onPress={(): void => void resend()}
    />
  );
}
