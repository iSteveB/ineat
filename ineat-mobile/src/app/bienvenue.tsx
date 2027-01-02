import { useRouter } from 'expo-router';
import Sparkles from 'lucide-react-native/icons/sparkles';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AllergenPicker } from '@/components/allergen-picker';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { useProfile } from '@/components/profile-provider';
import { Stepper } from '@/components/stepper';
import { WidgetCard } from '@/components/widget-card';
import { COLORS } from '@/lib/colors';
import { getPaywallHref } from '@/lib/paywall';
import {
  completeOnboarding,
  GOAL_LABELS,
  GOALS,
  MAX_SERVINGS,
} from '@/lib/profile';
import type { OnboardingAnswers, PrimaryGoal, Profile } from '@/lib/profile';
import { formatServings } from '@/lib/recipes';
import { canStartTrial } from '@/lib/subscription';

const GOAL_DESCRIPTIONS: Record<PrimaryGoal, string> = {
  REDUCE_WASTE: 'Consommer les produits qui arrivent bientôt à expiration.',
  SAVE_MONEY: 'Mieux suivre le budget et les dépenses alimentaires.',
  EAT_BETTER: 'Privilégier des propositions adaptées à mes préférences.',
  FIND_MEAL_IDEAS: 'Transformer plus facilement mon stock en repas.',
};

const DEFAULT_SERVINGS = 4;

type PendingAction = 'save' | 'skip';

interface GoalTileProps {
  goal: PrimaryGoal;
  isSelected: boolean;
  isDisabled: boolean;
  onPress: () => void;
}

function GoalTile({
  goal,
  isSelected,
  isDisabled,
  onPress,
}: GoalTileProps): ReactElement {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className={`rounded-lg border p-4 ${
        isSelected
          ? 'border-accent-600 bg-accent-50'
          : 'border-neutral-300 bg-surface active:bg-neutral-100'
      }`}
    >
      <Text
        className={`font-sans-medium text-base ${
          isSelected ? 'text-accent-800' : 'text-neutral-900'
        }`}
      >
        {GOAL_LABELS[goal]}
      </Text>
      <Text className="mt-0.5 font-sans text-sm text-neutral-600">
        {GOAL_DESCRIPTIONS[goal]}
      </Text>
    </Pressable>
  );
}

/** Affiché une seule fois, tant que le compte n'a ni répondu ni passé. */
export default function WelcomeScreen(): ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useProfile();
  const [defaultServings, setDefaultServings] = useState<number>(
    profile?.defaultServings ?? DEFAULT_SERVINGS,
  );
  const [allergens, setAllergens] = useState<string[]>(
    profile?.preferences.allergens ?? [],
  );
  const [primaryGoal, setPrimaryGoal] = useState<PrimaryGoal | null>(
    profile?.primaryGoal ?? null,
  );
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const isSaving: boolean = pendingAction !== null;

  const finish = async (answers: OnboardingAnswers | null): Promise<void> => {
    setPendingAction(answers === null ? 'skip' : 'save');
    setError(null);
    try {
      // Sans le profil à jour, l'accueil renverrait ici.
      const updated: Profile = await completeOnboarding(answers);
      setProfile(updated);
      router.replace(
        canStartTrial(updated) ? getPaywallHref(updated, 'WELCOME') : '/',
      );
    } catch {
      setError(
        'Impossible d’enregistrer vos réponses. Réessayez dans un instant.',
      );
      setPendingAction(null);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView
        contentContainerClassName="gap-4 px-4 pb-4"
        contentContainerStyle={{ paddingTop: insets.top + 24 }}
      >
        <View>
          <View className="mb-3 size-11 items-center justify-center rounded-full bg-accent-50">
            <Sparkles size={20} color={COLORS.accent700} />
          </View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Faisons connaissance
          </Text>
          <Text className="font-sans text-base text-neutral-600">
            Trois questions pour des suggestions à votre goût. Vous pourrez tout
            modifier plus tard.
          </Text>
        </View>

        <WidgetCard title="Pour combien de personnes cuisinez-vous habituellement ?">
          <Stepper
            label="Nombre de personnes"
            isLabelHidden
            value={defaultServings}
            valueLabel={formatServings(defaultServings)}
            max={MAX_SERVINGS}
            isDisabled={isSaving}
            onChange={setDefaultServings}
          />
        </WidgetCard>

        <WidgetCard title="Avez-vous des allergies ou intolérances ?">
          <AllergenPicker
            allergens={allergens}
            isDisabled={isSaving}
            onChange={setAllergens}
          />
        </WidgetCard>

        <WidgetCard title="Quel est votre objectif principal ?">
          <View
            accessibilityLabel="Objectif principal"
            accessibilityRole="radiogroup"
            className="gap-2"
          >
            {GOALS.map((goal: PrimaryGoal): ReactElement => (
              <GoalTile
                key={goal}
                goal={goal}
                isSelected={goal === primaryGoal}
                isDisabled={isSaving}
                onPress={(): void => setPrimaryGoal(goal)}
              />
            ))}
          </View>
        </WidgetCard>
      </ScrollView>

      <View
        className="gap-2 border-t border-neutral-200 bg-surface px-4 pt-3"
        style={{ paddingBottom: insets.bottom + 8 }}
      >
        {error !== null && <ErrorNotice message={error} />}
        <Button
          label="Enregistrer et continuer"
          isBusy={pendingAction === 'save'}
          isDisabled={isSaving}
          onPress={(): void =>
            void finish({ defaultServings, allergens, primaryGoal })
          }
        />
        <Button
          label="Plus tard"
          variant="ghost"
          isBusy={pendingAction === 'skip'}
          isDisabled={isSaving}
          onPress={(): void => void finish(null)}
        />
      </View>
    </View>
  );
}
