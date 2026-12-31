import Check from 'lucide-react-native/icons/check';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { useProfile } from '@/components/profile-provider';
import { SuccessNotice } from '@/components/success-notice';
import { WidgetCard } from '@/components/widget-card';
import { getErrorMessage } from '@/lib/api';
import { COLORS } from '@/lib/colors';
import { ALLERGENS, DIETS } from '@/lib/dietary';
import type { DietaryOption } from '@/lib/dietary';
import { getDietaryPreferences, updateDietaryPreferences } from '@/lib/profile';
import type { DietaryPreferences } from '@/lib/profile';

interface OptionTileProps {
  label: string;
  isSelected: boolean;
  isDisabled: boolean;
  onPress: () => void;
}

const toggle = (ids: string[], id: string): string[] =>
  ids.includes(id)
    ? ids.filter((other: string): boolean => other !== id)
    : [...ids, id];

function OptionTile({
  label,
  isSelected,
  isDisabled,
  onPress,
}: OptionTileProps): ReactElement {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className={`min-h-12 grow basis-[45%] flex-row items-center justify-center gap-1.5 rounded-lg border px-3 py-2 ${
        isSelected
          ? 'border-accent-600 bg-accent-50'
          : 'border-neutral-300 bg-surface active:bg-neutral-100'
      }`}
    >
      {isSelected && <Check size={16} color={COLORS.accent800} />}
      <Text
        className={`shrink text-center text-sm ${
          isSelected
            ? 'font-sans-semibold text-accent-800'
            : 'font-sans-medium text-neutral-700'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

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
          <View className="flex-row flex-wrap gap-2">
            <OptionTile
              label="Aucune"
              isSelected={allergens.length === 0}
              isDisabled={isSaving}
              onPress={(): void => change({ allergens: [], diets })}
            />
            {ALLERGENS.map(({ id, label }: DietaryOption): ReactElement => (
              <OptionTile
                key={id}
                label={label}
                isSelected={allergens.includes(id)}
                isDisabled={isSaving}
                onPress={(): void =>
                  change({ allergens: toggle(allergens, id), diets })
                }
              />
            ))}
          </View>
          <View className="mt-4 flex-row gap-2 rounded-lg bg-warning-50 p-3">
            <View className="pt-0.5">
              <TriangleAlert size={16} color={COLORS.warning700} />
            </View>
            <Text className="flex-1 font-sans text-sm text-neutral-700">
              Les suggestions InEat ne remplacent jamais la vérification des
              ingrédients et des étiquettes.
            </Text>
          </View>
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
                  change({ allergens, diets: toggle(diets, id) })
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
