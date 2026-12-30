import DateTimePicker from '@react-native-community/datetimepicker';
import type { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { Choice } from '@/components/choice';
import { formatFullDate, toDay, toLocalDate } from '@/lib/format';
import { STORAGE_LOCATIONS } from '@/lib/storage-locations';

interface FieldProps {
  label: string;
  hint?: string;
  children: ReactNode;
}

interface DateFieldProps {
  label: string;
  hint?: string;
  /** Jour au format AAAA-MM-JJ. */
  day: string | null;
  isDisabled: boolean;
  maximumDate?: Date;
  onChange: (day: string) => void;
  /** Absent quand la date est obligatoire. */
  onRemove?: () => void;
}

interface StorageFieldProps {
  storage: string | null;
  isDisabled: boolean;
  onChange: (storage: string) => void;
}

export const INPUT_CLASS_NAME =
  'h-12 rounded-md border border-neutral-400 bg-surface px-3 font-sans text-base text-neutral-900 focus:border-accent-700';

export function Field({ label, hint, children }: FieldProps): ReactElement {
  return (
    <View className="gap-2">
      <Text className="font-sans-medium text-base text-neutral-900">
        {label}
      </Text>
      {children}
      {hint !== undefined && (
        <Text className="font-sans text-sm text-neutral-600">{hint}</Text>
      )}
    </View>
  );
}

/** Une date, choisie dans le calendrier du téléphone. */
export function DateField({
  label,
  hint,
  day,
  isDisabled,
  maximumDate,
  onChange,
  onRemove,
}: DateFieldProps): ReactElement {
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);

  const handlePick = (_event: DateTimePickerChangeEvent, date: Date): void => {
    onChange(toDay(date));
    // Sur Android, le calendrier est une fenêtre qui se ferme après le choix.
    if (Platform.OS === 'android') setIsPickerOpen(false);
  };

  return (
    <Field label={label} hint={hint}>
      <View className="flex-row gap-2">
        <Pressable
          accessibilityLabel={`${label} : ${day === null ? 'choisir une date' : formatFullDate(day)}`}
          accessibilityRole="button"
          disabled={isDisabled}
          onPress={(): void => setIsPickerOpen(!isPickerOpen)}
          className="h-12 flex-1 justify-center rounded-md border border-neutral-400 bg-surface px-3 active:bg-neutral-100"
        >
          <Text
            className={`font-sans text-base ${
              day === null ? 'text-neutral-500' : 'text-neutral-900'
            }`}
          >
            {day === null ? 'Choisir une date' : formatFullDate(day)}
          </Text>
        </Pressable>
        {day !== null && onRemove !== undefined && (
          <Pressable
            accessibilityLabel={`Retirer la ${label.toLowerCase()}`}
            accessibilityRole="button"
            disabled={isDisabled}
            onPress={(): void => {
              onRemove();
              setIsPickerOpen(false);
            }}
            className="h-12 justify-center px-3"
          >
            <Text className="font-sans-medium text-sm text-accent-700">
              Retirer
            </Text>
          </Pressable>
        )}
      </View>
      {isPickerOpen && (
        <DateTimePicker
          mode="date"
          locale="fr-FR"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          maximumDate={maximumDate}
          value={day === null ? new Date() : toLocalDate(day)}
          onValueChange={handlePick}
          onDismiss={(): void => setIsPickerOpen(false)}
        />
      )}
    </Field>
  );
}

export function StorageField({
  storage,
  isDisabled,
  onChange,
}: StorageFieldProps): ReactElement {
  return (
    <Field label="Rangement">
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {STORAGE_LOCATIONS.map((location: string): ReactElement => (
          <Choice
            key={location}
            label={location}
            isActive={storage === location}
            isDisabled={isDisabled}
            onPress={(): void => onChange(location)}
          />
        ))}
      </View>
    </Field>
  );
}
