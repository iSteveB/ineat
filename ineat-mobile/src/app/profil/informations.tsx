import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { z } from 'zod';

import { Avatar } from '@/components/avatar';
import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { Choice } from '@/components/choice';
import { EmailCard } from '@/components/email-card';
import { ErrorNotice } from '@/components/error-notice';
import { Field, INPUT_CLASS_NAME } from '@/components/form-fields';
import { KeyboardSpace } from '@/components/keyboard-space';
import { useProfile } from '@/components/profile-provider';
import { Stepper } from '@/components/stepper';
import { SuccessNotice } from '@/components/success-notice';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import {
  GOAL_LABELS,
  GOALS,
  MAX_SERVINGS,
  updatePersonalInfo,
} from '@/lib/profile';
import type { PrimaryGoal, Profile } from '@/lib/profile';
import { formatServings } from '@/lib/recipes';
import { useBottomInset } from '@/lib/use-keyboard';

const PersonalInfoSchema = z.object({
  firstName: z.string().trim().min(1, 'Indiquez votre prénom'),
  lastName: z.string().trim().min(1, 'Indiquez votre nom'),
});

function PersonalInfoForm({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: () => Promise<void>;
}): ReactElement {
  const [firstName, setFirstName] = useState<string>(profile.firstName);
  const [lastName, setLastName] = useState<string>(profile.lastName);
  const [servings, setServings] = useState<number>(profile.defaultServings);
  const [goal, setGoal] = useState<PrimaryGoal | null>(
    profile.primaryGoal ?? null,
  );
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isChanged: boolean =
    firstName.trim() !== profile.firstName ||
    lastName.trim() !== profile.lastName ||
    servings !== profile.defaultServings ||
    goal !== (profile.primaryGoal ?? null);

  const save = async (): Promise<void> => {
    setError(null);
    setIsSaved(false);
    const info = PersonalInfoSchema.safeParse({
      firstName,
      lastName,
    });
    if (!info.success) {
      setError(info.error.issues[0]?.message ?? 'Vérifiez vos informations');
      return;
    }

    setIsSaving(true);
    try {
      await updatePersonalInfo({
        firstName: info.data.firstName,
        lastName: info.data.lastName,
        defaultServings: servings,
        primaryGoal: goal,
      });
      await onSaved();
      setIsSaved(true);
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <WidgetCard
        title="Informations de base"
        subtitle="Ces informations restent privées."
      >
        <View className="gap-5">
          <Field label="Prénom">
            <TextInput
              accessibilityLabel="Prénom"
              autoComplete="given-name"
              editable={!isSaving}
              onChangeText={setFirstName}
              value={firstName}
              className={INPUT_CLASS_NAME}
            />
          </Field>
          <Field label="Nom">
            <TextInput
              accessibilityLabel="Nom"
              autoComplete="family-name"
              editable={!isSaving}
              onChangeText={setLastName}
              value={lastName}
              className={INPUT_CLASS_NAME}
            />
          </Field>
        </View>
      </WidgetCard>

      <WidgetCard title="Vos habitudes">
        <View className="gap-5">
          <Stepper
            label="Personnes à table"
            value={servings}
            valueLabel={formatServings(servings)}
            max={MAX_SERVINGS}
            isDisabled={isSaving}
            onChange={setServings}
          />
          <Field
            label="Objectif principal"
            hint="Il adapte les conseils de votre accueil. Touchez-le à nouveau pour le retirer."
          >
            <View accessibilityRole="radiogroup" className="gap-2">
              {GOALS.map((id: PrimaryGoal): ReactElement => (
                <Choice
                  key={id}
                  label={GOAL_LABELS[id]}
                  isActive={goal === id}
                  isDisabled={isSaving}
                  onPress={(): void => setGoal(goal === id ? null : id)}
                />
              ))}
            </View>
          </Field>
        </View>
      </WidgetCard>

      {error !== null && <ErrorNotice message={error} />}
      {isSaved && !isChanged && (
        <SuccessNotice
          title="Profil mis à jour"
          description="Vos modifications sont enregistrées."
        />
      )}
      <Button
        label={isSaving ? 'Enregistrement…' : 'Enregistrer les modifications'}
        isBusy={isSaving}
        isDisabled={!isChanged}
        onPress={(): void => void save()}
      />
    </>
  );
}

export default function PersonalInfoScreen(): ReactElement {
  const router = useRouter();
  const bottomInset: number = useBottomInset();
  const { profile, refresh } = useProfile();

  return (
    <KeyboardSpace>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 p-4"
        contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      >
        <BackLink label="Retour" />
        <View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Informations personnelles
          </Text>
          <Text className="font-sans text-base text-neutral-600">
            Votre photo, votre nom, votre adresse e-mail et vos habitudes.
          </Text>
        </View>
        {profile === null ? (
          <ActivityIndicator
            size="large"
            color={COLORS.accent600}
            className="py-16"
          />
        ) : (
          <>
            <View className="card items-center gap-3 p-4">
              <Avatar
                name={`${profile.firstName} ${profile.lastName}`}
                url={profile.avatarUrl}
                className="size-28 bg-brand-100"
                initialsClassName="font-sans-semibold text-4xl text-brand-800"
              />
              <Button
                label={
                  profile.avatarUrl ? 'Changer la photo' : 'Ajouter une photo'
                }
                size="sm"
                variant="secondary"
                onPress={(): void => router.push('/profil/photo')}
              />
            </View>
            <EmailCard email={profile.email} onChanged={refresh} />
            <PersonalInfoForm profile={profile} onSaved={refresh} />
          </>
        )}
      </ScrollView>
    </KeyboardSpace>
  );
}
