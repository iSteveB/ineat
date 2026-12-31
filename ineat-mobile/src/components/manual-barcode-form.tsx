import Keyboard from 'lucide-react-native/icons/keyboard';
import Search from 'lucide-react-native/icons/search';
import Camera from 'lucide-react-native/icons/camera';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { Field, INPUT_CLASS_NAME } from '@/components/form-fields';
import { COLORS } from '@/lib/colors';
import { getBarcodeError } from '@/lib/add-product';

interface ManualBarcodeFormProps {
  initialBarcode: string;
  isSearching: boolean;
  /** Échec de la recherche. */
  error: string | null;
  onSearch: (barcode: string) => void;
  onBackToCamera: () => void;
}

/** Saisie du code quand la caméra ne le lit pas. */
export function ManualBarcodeForm({
  initialBarcode,
  isSearching,
  error,
  onSearch,
  onBackToCamera,
}: ManualBarcodeFormProps): ReactElement {
  const [barcode, setBarcode] = useState<string>(initialBarcode);
  const [inputError, setInputError] = useState<string | null>(null);

  const handleSubmit = (): void => {
    const nextError: string | null = getBarcodeError(barcode);
    setInputError(nextError);
    if (nextError === null) onSearch(barcode);
  };
  const shownError: string | null = inputError ?? error;

  return (
    <View className="card gap-5 p-6">
      <View className="items-center gap-2">
        <View className="mb-2 size-12 items-center justify-center rounded-lg bg-accent-50">
          <Keyboard size={24} color={COLORS.accent700} />
        </View>
        <Text
          accessibilityRole="header"
          className="type-h2 text-center text-neutral-900"
        >
          Saisie manuelle
        </Text>
        <Text className="text-center font-sans text-base text-neutral-700">
          Entrez le code-barres si la caméra ne le détecte pas.
        </Text>
      </View>

      <Field label="Code-barres" hint="Les 8 ou 13 chiffres sous les barres.">
        <TextInput
          accessibilityLabel="Code-barres"
          autoComplete="off"
          autoFocus
          editable={!isSearching}
          inputMode="numeric"
          maxLength={13}
          onChangeText={(value: string): void => {
            setBarcode(value.replace(/\s/g, ''));
            setInputError(null);
          }}
          onSubmitEditing={handleSubmit}
          returnKeyType="search"
          value={barcode}
          className={INPUT_CLASS_NAME}
        />
      </Field>

      {shownError !== null && <ErrorNotice message={shownError} />}

      <View className="gap-2">
        <Button
          label={isSearching ? 'Recherche…' : 'Rechercher le produit'}
          icon={Search}
          isBusy={isSearching}
          isDisabled={barcode === ''}
          onPress={handleSubmit}
        />
        <Button
          label="Retour au scan"
          icon={Camera}
          variant="secondary"
          onPress={onBackToCamera}
        />
      </View>
    </View>
  );
}
