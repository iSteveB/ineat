import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, TextInput, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { Field, INPUT_CLASS_NAME } from '@/components/form-fields';
import { SuccessNotice } from '@/components/success-notice';
import { WidgetCard } from '@/components/widget-card';
import { confirmEmailChange, requestEmailChange } from '@/lib/account';
import type { EmailChangeStatus } from '@/lib/account';
import { getErrorMessage } from '@/lib/api';
import { CODE_LENGTH } from '@/lib/auth';

type Step = 'IDLE' | 'EDITING' | 'CODE';
type Action = 'SEND' | 'RESEND' | 'CONFIRM';

const EmailSchema = z.string().trim().toLowerCase().email();

interface EmailCardProps {
  email: string;
  /** Relit le profil après le changement. */
  onChanged: () => Promise<void>;
}

/** L'adresse du compte, à changer avec un code reçu à la nouvelle. */
export function EmailCard({ email, onChanged }: EmailCardProps): ReactElement {
  const [step, setStep] = useState<Step>('IDLE');
  const [newEmail, setNewEmail] = useState<string>('');
  const [code, setCode] = useState<string>('');
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isBusy: boolean = action !== null;

  const goTo = (next: Step): void => {
    setStep(next);
    setCode('');
    setError(null);
    setNotice(null);
  };

  const run = async (
    current: Action,
    send: () => Promise<EmailChangeStatus>,
  ): Promise<void> => {
    setError(null);
    setNotice(null);
    setAction(current);
    try {
      const status: EmailChangeStatus = await send();
      if (status === 'UPDATED') {
        await onChanged();
        goTo('IDLE');
        setNotice('Adresse e-mail modifiée');
      } else {
        goTo('CODE');
        if (current === 'RESEND') setNotice('Nouveau code envoyé');
      }
    } catch (runError) {
      setError(getErrorMessage(runError));
    } finally {
      setAction(null);
    }
  };

  const sendCode = async (current: 'SEND' | 'RESEND'): Promise<void> => {
    const parsed = EmailSchema.safeParse(newEmail);
    if (!parsed.success) {
      setError(
        'Indiquez une adresse e-mail valide, par exemple prenom@exemple.fr',
      );
      return;
    }
    setNewEmail(parsed.data);
    await run(current, (): Promise<EmailChangeStatus> =>
      requestEmailChange(parsed.data),
    );
  };

  const confirm = (): Promise<void> =>
    run('CONFIRM', (): Promise<EmailChangeStatus> => confirmEmailChange(code));

  return (
    <WidgetCard
      title="Adresse e-mail"
      subtitle="Elle vous sert aussi à vous connecter."
    >
      <View className="gap-4">
        {step === 'IDLE' && (
          <View className="flex-row items-center gap-3">
            <Text className="flex-1 font-sans-medium text-base text-neutral-900">
              {email}
            </Text>
            <Button
              label="Modifier"
              variant="secondary"
              size="sm"
              onPress={(): void => {
                setNewEmail('');
                goTo('EDITING');
              }}
            />
          </View>
        )}

        {step === 'EDITING' && (
          <Field
            label="Nouvelle adresse e-mail"
            hint="Nous y enverrons un code. D’ici là, votre adresse actuelle ne change pas."
          >
            <TextInput
              accessibilityLabel="Nouvelle adresse e-mail"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              autoFocus
              editable={!isBusy}
              inputMode="email"
              onChangeText={setNewEmail}
              onSubmitEditing={(): void => void sendCode('SEND')}
              returnKeyType="send"
              value={newEmail}
              className={INPUT_CLASS_NAME}
            />
          </Field>
        )}

        {step === 'CODE' && (
          <>
            <Text className="font-sans text-base text-neutral-700">
              Saisissez le code envoyé à{' '}
              <Text className="font-sans-medium text-neutral-900">
                {newEmail}
              </Text>
              . Il reste valable 15 minutes.
            </Text>
            <Field
              label="Code de confirmation"
              hint="Rien reçu ? Regardez aussi dans vos courriers indésirables."
            >
              <TextInput
                accessibilityLabel="Code de confirmation"
                autoComplete="one-time-code"
                autoFocus
                editable={!isBusy}
                inputMode="numeric"
                onChangeText={(text: string): void =>
                  setCode(text.replace(/\D/g, '').slice(0, CODE_LENGTH))
                }
                textContentType="oneTimeCode"
                value={code}
                className={INPUT_CLASS_NAME}
              />
            </Field>
          </>
        )}

        {error !== null && <ErrorNotice message={error} />}
        {notice !== null && (
          <SuccessNotice
            title={notice}
            description={
              step === 'IDLE'
                ? 'Utilisez-la à votre prochaine connexion.'
                : 'Seul le dernier code reçu fonctionne.'
            }
          />
        )}

        {step === 'EDITING' && (
          <View className="gap-3">
            <Button
              label={action === 'SEND' ? 'Envoi…' : 'Recevoir un code'}
              isBusy={action === 'SEND'}
              isDisabled={newEmail.trim() === ''}
              onPress={(): void => void sendCode('SEND')}
            />
            <Button
              label="Annuler"
              variant="ghost"
              isDisabled={isBusy}
              onPress={(): void => goTo('IDLE')}
            />
          </View>
        )}
        {step === 'CODE' && (
          <View className="gap-3">
            <Button
              label={
                action === 'CONFIRM' ? 'Vérification…' : 'Confirmer l’adresse'
              }
              isBusy={action === 'CONFIRM'}
              isDisabled={isBusy || code.length !== CODE_LENGTH}
              onPress={(): void => void confirm()}
            />
            <Button
              label={action === 'RESEND' ? 'Envoi…' : 'Renvoyer un code'}
              variant="secondary"
              isBusy={action === 'RESEND'}
              isDisabled={isBusy}
              onPress={(): void => void sendCode('RESEND')}
            />
            <Button
              label="Changer d’adresse"
              variant="ghost"
              isDisabled={isBusy}
              onPress={(): void => goTo('EDITING')}
            />
          </View>
        )}
      </View>
    </WidgetCard>
  );
}
