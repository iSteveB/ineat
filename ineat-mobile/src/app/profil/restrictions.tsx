import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AllergenPicker } from '@/components/allergen-picker';
import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { OptionTile } from '@/components/option-tile';
import { useProfile } from '@/components/profile-provider';
import { SuccessNotice } from '@/components/success-notice';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { DIETS, toggleOption } from '@/lib/dietary';
import type { DietaryOption } from '@/lib/dietary';
import { getDietaryPreferences, updateDietaryPreferences } from '@/lib/profile';
import type { DietaryPreferences } from '@/lib/profile';

export default function DietaryRestrictionsScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const { refresh: refreshProfile } = useProfile();
  // `null` tant que rien n'est lu : enregistrer effacerait les choix existants.
  const [preferences, setPreferences] = useState<DietaryPreferences | null>(
    null,
  );
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadPreferences = useCallback(async (): Promise<void> => {
    try {
      setPreferences(await getDietaryPreferences());
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  }, []);

  useEffect((): void => {
    void loadPreferences();
  }, [loadPreferences]);

  const change = (updated: DietaryPreferences): void => {
    setIsSaved(false);
    setPreferences(updated);
  };

  const save = async (current: DietaryPreferences): Promise<void> => {
    setIsSaving(true);
    setIsSaved(false);
    setError(null);
    try {
      await updateDietaryPreferences(current);
      await refreshProfile();
      setIsSaved(true);
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  const renderForm = (current: DietaryPreferences): ReactElement => {
    const { allergens, diets } = current;
    return (
      <>
        <WidgetCard
          title="Allergies et intolérances"
          subtitle="Sélectionnez ce que vous ne pouvez pas manger."
        >
          <AllergenPicker
            allergens={allergens}
            isDisabled={isSaving}
            onChange={(updated: string[]): void =>
              change({ allergens: updated, diets })
            }
          />
        </WidgetCard>

        <WidgetCard
          title="Régimes alimentaires"
          subtitle="Sélectionnez les régimes alimentaires que vous suivez."
        >
          <View className="flex-row flex-wrap gap-2">
            {DIETS.map(({ id, label }: DietaryOption): ReactElement => (
              <OptionTile
                key={id}
                label={label}
                isSelected={diets.includes(id)}
                isDisabled={isSaving}
                onPress={(): void =>
                  change({ allergens, diets: toggleOption(diets, id) })
                }
              />
            ))}
          </View>
        </WidgetCard>
      </>
    );
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="gap-4 p-4">
        <BackLink label="Retour" />
        <View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Restrictions alimentaires
          </Text>
          <Text className="font-sans text-base text-neutral-600">
            Pour des idées de recettes adaptées à votre table.
          </Text>
        </View>
        {preferences !== null && renderForm(preferences)}
        {preferences === null &&
          (error === null ? (
            <ActivityIndicator
              size="large"
              color={COLORS.accent600}
              className="py-16"
            />
          ) : (
            <ErrorNotice
              message={error}
              onRetry={(): void => {
                setError(null);
                void loadPreferences();
              }}
            />
          ))}
      </ScrollView>

      {preferences !== null && (
        <View
          className="gap-3 border-t border-neutral-200 bg-surface px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          {error !== null && <ErrorNotice message={error} />}
          {isSaved && (
            <SuccessNotice
              title="Préférences enregistrées"
              description="Vos prochaines idées de recettes en tiendront compte."
            />
          )}
          <Button
            label={
              isSaving ? 'Enregistrement…' : 'Enregistrer les modifications'
            }
            isBusy={isSaving}
            onPress={(): void => void save(preferences)}
          />
        </View>
      )}
    </View>
  );
}
