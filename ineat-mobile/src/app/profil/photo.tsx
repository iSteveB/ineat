import { useNavigation, useRouter } from 'expo-router';
import Camera from 'lucide-react-native/icons/camera';
import ImageIcon from 'lucide-react-native/icons/image';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { BackLink } from '@/components/back-link';
import { Button } from '@/components/button';
import { ErrorNotice } from '@/components/error-notice';
import { useProfile } from '@/components/profile-provider';
import { getErrorMessage } from '@/lib/api';
import {
  CameraDeniedError,
  deleteAvatar,
  pickPhoto,
  updateAvatar,
} from '@/lib/avatar';
import type { PhotoSource, PickedPhoto } from '@/lib/avatar';

const PICK_ERRORS: Record<PhotoSource, string> = {
  camera:
    'Impossible d’utiliser cette photo. Reprenez-la ou choisissez-en une.',
  library: 'Impossible d’ouvrir cette photo. Choisissez-en une autre.',
};
const CAMERA_DENIED =
  'InEat n’a pas accès à l’appareil photo. Autorisez-le dans les réglages du téléphone.';

type PendingAction = PhotoSource | 'save' | 'delete';

export default function ProfilePhotoScreen(): ReactElement {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useProfile();
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isCameraDenied, setIsCameraDenied] = useState<boolean>(false);

  const isBusy: boolean = pendingAction !== null;
  const hasAvatar: boolean = Boolean(profile?.avatarUrl);

  const start = (action: PendingAction): void => {
    setPendingAction(action);
    setError(null);
    setIsCameraDenied(false);
  };

  const pick = async (source: PhotoSource): Promise<void> => {
    start(source);
    try {
      const picked: PickedPhoto | null = await pickPhoto(source);
      if (picked !== null) setPhoto(picked);
    } catch (pickError) {
      const isDenied: boolean = pickError instanceof CameraDeniedError;
      setIsCameraDenied(isDenied);
      setError(isDenied ? CAMERA_DENIED : PICK_ERRORS[source]);
    } finally {
      setPendingAction(null);
    }
  };

  /** Enregistre le changement, puis revient à la page précédente. */
  const apply = async (
    action: 'save' | 'delete',
    change: () => Promise<string | null>,
  ): Promise<void> => {
    start(action);
    try {
      const avatarUrl: string | null = await change();
      if (profile !== null) setProfile({ ...profile, avatarUrl });
      // La page a pu être quittée pendant l'envoi.
      if (navigation.isFocused()) router.back();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setPendingAction(null);
    }
  };

  const confirmDelete = (): void =>
    Alert.alert('Supprimer votre photo ?', 'Vos initiales la remplaceront.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: (): void =>
          void apply('delete', async (): Promise<null> => {
            await deleteAvatar();
            return null;
          }),
      },
    ]);

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="gap-4 p-4">
        <BackLink label="Retour" />
        <View>
          <Text accessibilityRole="header" className="type-h1 text-neutral-900">
            Photo de profil
          </Text>
          <Text className="font-sans text-base text-neutral-600">
            {hasAvatar
              ? 'Choisissez une nouvelle photo ou supprimez l’actuelle.'
              : 'Choisissez une photo ou prenez-en une.'}
          </Text>
        </View>

        <View className="card gap-3 p-4">
          <Avatar
            name={`${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`}
            url={photo?.uri ?? profile?.avatarUrl}
            className="my-4 size-40 self-center bg-brand-100"
            initialsClassName="font-sans-semibold text-5xl text-brand-800"
          />
          <Button
            label="Choisir dans la galerie"
            icon={ImageIcon}
            variant="secondary"
            isBusy={pendingAction === 'library'}
            isDisabled={isBusy}
            onPress={(): void => void pick('library')}
          />
          <Button
            label="Prendre une photo"
            icon={Camera}
            variant="secondary"
            isBusy={pendingAction === 'camera'}
            isDisabled={isBusy}
            onPress={(): void => void pick('camera')}
          />
          {hasAvatar && photo === null && (
            <Button
              label={
                pendingAction === 'delete'
                  ? 'Suppression…'
                  : 'Supprimer la photo'
              }
              icon={Trash2}
              variant="ghost"
              isBusy={pendingAction === 'delete'}
              isDisabled={isBusy}
              onPress={confirmDelete}
            />
          )}
        </View>
      </ScrollView>

      {(photo !== null || error !== null) && (
        <View
          className="gap-3 border-t border-neutral-200 bg-surface px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          {error !== null && <ErrorNotice message={error} />}
          {isCameraDenied && (
            <Button
              label="Ouvrir les réglages"
              variant="secondary"
              onPress={(): void => void Linking.openSettings()}
            />
          )}
          {photo !== null && (
            <Button
              label={pendingAction === 'save' ? 'Envoi…' : 'Enregistrer'}
              isBusy={pendingAction === 'save'}
              isDisabled={isBusy}
              onPress={(): void =>
                void apply('save', (): Promise<string> => updateAvatar(photo))
              }
            />
          )}
        </View>
      )}
    </View>
  );
}
