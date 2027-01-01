import Mail from 'lucide-react-native/icons/mail';
import Send from 'lucide-react-native/icons/send';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Choice } from '@/components/choice';
import { ErrorNotice } from '@/components/error-notice';
import { Field } from '@/components/form-fields';
import { SuccessNotice } from '@/components/success-notice';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import {
  MAX_MESSAGE_LENGTH,
  MIN_MESSAGE_LENGTH,
  sendSupportMessage,
  SUPPORT_SUBJECT_LABELS,
  SUPPORT_SUBJECTS,
} from '@/lib/support';
import type { SupportSubject } from '@/lib/support';

/** Message à l'équipe InEat, qui répond à l'adresse du compte. */
export function ContactCard({ email }: { email: string }): ReactElement {
  const [subject, setSubject] = useState<SupportSubject>('ACCOUNT');
  const [message, setMessage] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isSent, setIsSent] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedMessage: string = message.trim();
  const isTooShort: boolean = trimmedMessage.length < MIN_MESSAGE_LENGTH;

  const changeMessage = (text: string): void => {
    setMessage(text);
    setError(null);
    setIsSent(false);
  };

  const send = async (): Promise<void> => {
    setError(null);
    setIsSending(true);
    try {
      await sendSupportMessage(subject, trimmedMessage);
      setMessage('');
      setIsSent(true);
    } catch (sendError) {
      setError(getErrorMessage(sendError));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <WidgetCard
      title="Une question ou une idée ?"
      subtitle="Votre message est envoyé directement à l’équipe InEat."
    >
      <View className="gap-5">
        <Field
          label="Votre adresse e-mail"
          hint="Nous répondrons à cette adresse."
        >
          <View className="h-12 flex-row items-center gap-3 rounded-md border border-neutral-200 bg-neutral-50 px-3">
            <Mail size={16} color={COLORS.neutral600} />
            <Text
              numberOfLines={1}
              className="flex-1 font-sans text-base text-neutral-900"
            >
              {email}
            </Text>
          </View>
        </Field>

        <Field label="Sujet">
          <View
            accessibilityRole="radiogroup"
            className="flex-row flex-wrap gap-2"
          >
            {SUPPORT_SUBJECTS.map((id: SupportSubject): ReactElement => (
              <Choice
                key={id}
                label={SUPPORT_SUBJECT_LABELS[id]}
                isActive={subject === id}
                isDisabled={isSending}
                onPress={(): void => setSubject(id)}
              />
            ))}
          </View>
        </Field>

        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-4">
            <Text className="font-sans-medium text-base text-neutral-900">
              Message
            </Text>
            <Text className="font-sans text-xs text-neutral-600">
              {message.length}/2 000
            </Text>
          </View>
          <TextInput
            accessibilityLabel="Message"
            editable={!isSending}
            maxLength={MAX_MESSAGE_LENGTH}
            multiline
            onChangeText={changeMessage}
            placeholder={
              subject === 'FEATURE_REQUEST'
                ? 'Décrivez votre idée et le problème qu’elle vous aiderait à résoudre.'
                : 'Expliquez votre demande avec le plus de détails possible.'
            }
            placeholderTextColorClassName="accent-neutral-500"
            textAlignVertical="top"
            value={message}
            className="min-h-36 rounded-md border border-neutral-400 bg-surface px-3 py-3 font-sans text-base text-neutral-900 focus:border-accent-700"
          />
          {trimmedMessage !== '' && isTooShort && (
            <Text className="font-sans text-sm text-neutral-600">
              Encore quelques mots : {MIN_MESSAGE_LENGTH} caractères minimum.
            </Text>
          )}
        </View>

        {isSent && (
          <SuccessNotice
            title="Message envoyé"
            description="Merci, nous vous répondons par e-mail dès que possible."
          />
        )}
        {error !== null && <ErrorNotice message={error} />}

        <Button
          label={isSending ? 'Envoi…' : 'Envoyer le message'}
          icon={Send}
          isBusy={isSending}
          isDisabled={isTooShort}
          onPress={(): void => void send()}
        />
      </View>
    </WidgetCard>
  );
}
