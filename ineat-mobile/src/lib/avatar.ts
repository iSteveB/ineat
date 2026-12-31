import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import {
  CameraType,
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';
import type { ImagePickerOptions, ImagePickerResult } from 'expo-image-picker';
import { z } from 'zod';

import { ApiError, fetchApi, requestApi } from '@/lib/api';

const PHOTO_SIZE = 512;
const UPLOAD_TIMEOUT_MS = 60_000;
const UPLOAD_ERROR =
  'La photo n’a pas pu être envoyée. Vérifiez votre connexion internet, puis réessayez.';

const PICKER_OPTIONS: ImagePickerOptions = {
  mediaTypes: 'images',
  allowsEditing: true,
  aspect: [1, 1],
};

export type PhotoSource = 'camera' | 'library';

export interface PickedPhoto {
  uri: string;
  /** Contenu à envoyer, sous la forme « data:image/jpeg;base64,… ». */
  data: string;
}

/** L'accès à l'appareil photo a été refusé. */
export class CameraDeniedError extends Error {}

/**
 * Ouvre l'appareil photo ou la galerie, puis allège la photo. La recréer retire
 * aussi ses informations cachées, comme le lieu de prise de vue.
 * Renvoie `null` si rien n'a été choisi.
 */
export const pickPhoto = async (
  source: PhotoSource,
): Promise<PickedPhoto | null> => {
  if (source === 'camera') {
    const { granted } = await requestCameraPermissionsAsync();
    if (!granted) throw new CameraDeniedError();
  }
  const result: ImagePickerResult =
    source === 'camera'
      ? await launchCameraAsync({
          ...PICKER_OPTIONS,
          cameraType: CameraType.front,
        })
      : await launchImageLibraryAsync(PICKER_OPTIONS);
  const original = result.assets?.[0];
  if (original === undefined) return null;

  const image = await ImageManipulator.manipulate(original.uri)
    .resize({ width: PHOTO_SIZE })
    .renderAsync();
  const { uri, base64 } = await image.saveAsync({
    base64: true,
    compress: 0.8,
    format: SaveFormat.JPEG,
  });
  if (base64 === undefined) throw new Error('Photo illisible');
  return {
    uri,
    data: base64.startsWith('data:')
      ? base64
      : `data:image/jpeg;base64,${base64}`,
  };
};

const UploadParamsSchema = z.object({
  cloudName: z.string(),
  uploadPreset: z.string(),
  folder: z.string(),
});
type UploadParams = z.infer<typeof UploadParamsSchema>;

const UploadedPhotoSchema = z.object({ secure_url: z.string() });

/** Cloudinary héberge les photos : elles ne passent pas par le backend. */
const sendToCloudinary = async (
  photo: PickedPhoto,
  { cloudName, uploadPreset, folder }: UploadParams,
): Promise<string> => {
  const form = new FormData();
  form.append('file', photo.data);
  form.append('upload_preset', uploadPreset);
  form.append('folder', folder);

  const controller = new AbortController();
  const timer = setTimeout((): void => controller.abort(), UPLOAD_TIMEOUT_MS);
  try {
    const response: Response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      { method: 'POST', body: form, signal: controller.signal },
    );
    if (!response.ok) throw new ApiError(UPLOAD_ERROR);
    return UploadedPhotoSchema.parse(await response.json()).secure_url;
  } catch {
    throw new ApiError(UPLOAD_ERROR);
  } finally {
    clearTimeout(timer);
  }
};

/** Remplace la photo de profil et renvoie son adresse. */
export const updateAvatar = async (photo: PickedPhoto): Promise<string> => {
  const params: UploadParams = await fetchApi(
    UploadParamsSchema,
    '/avatar/upload-signature',
  );
  const avatarUrl: string = await sendToCloudinary(photo, params);
  await requestApi('/avatar', {
    method: 'PATCH',
    body: JSON.stringify({ avatarUrl }),
  });
  return avatarUrl;
};

export const deleteAvatar = async (): Promise<void> => {
  await requestApi('/avatar', { method: 'DELETE' });
};
