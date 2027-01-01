import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UploadApiResponse, UploadApiErrorResponse } from 'cloudinary';
import { CLOUDINARY } from './cloudinary.provider';

@Injectable()
export class CloudinaryService {
  constructor(
    @Inject(CLOUDINARY)
    private readonly cloudinary: typeof import('cloudinary').v2,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Génère les paramètres pour un upload avec preset (méthode recommandée)
   * @param folder - Dossier de destination dans Cloudinary (ex: 'avatars', 'recipes')
   * @returns Objet contenant les paramètres nécessaires pour l'upload
   */
  generateUploadParams(folder: string): {
    cloudName: string;
    uploadPreset: string;
    folder: string;
  } {
    // Récupérer le upload preset depuis les variables d'environnement
    const uploadPreset = this.configService.get<string>(
      'CLOUDINARY_AVATAR_PRESET',
    );

    if (!uploadPreset) {
      throw new BadRequestException(
        "CLOUDINARY_AVATAR_PRESET non configuré dans les variables d'environnement",
      );
    }

    return {
      cloudName: this.cloudinary.config().cloud_name as string,
      uploadPreset,
      folder,
    };
  }

  /**
   * Génère une signature pour un upload sécurisé côté client (méthode alternative)
   * @param folder - Dossier de destination dans Cloudinary (ex: 'avatars', 'recipes')
   * @returns Objet contenant la signature et les paramètres nécessaires
   */
  generateUploadSignature(folder: string): {
    signature: string;
    timestamp: number;
    cloudName: string;
    apiKey: string;
    folder: string;
  } {
    const timestamp = Math.round(Date.now() / 1000);
    const params = {
      timestamp,
      folder,
    };

    const signature = this.cloudinary.utils.api_sign_request(
      params,
      this.cloudinary.config().api_secret as string,
    );

    return {
      signature,
      timestamp,
      cloudName: this.cloudinary.config().cloud_name as string,
      apiKey: this.cloudinary.config().api_key as string,
      folder,
    };
  }

  /**
   * Upload une image depuis un buffer (utilisation côté serveur)
   * @param file - Buffer du fichier
   * @param folder - Dossier de destination
   * @param publicId - ID public optionnel pour l'image
   * @returns URL de l'image uploadée
   */
  async uploadImage(
    file: Buffer,
    folder: string,
    publicId?: string,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const uploadOptions = {
        folder,
        resource_type: 'image' as const,
        public_id: publicId,
        transformation: [{ quality: 'auto' }, { fetch_format: 'auto' }],
      };

      this.cloudinary.uploader
        .upload_stream(
          uploadOptions,
          (
            error: UploadApiErrorResponse | undefined,
            result: UploadApiResponse | undefined,
          ) => {
            if (error) {
              reject(
                new BadRequestException(
                  `Erreur lors de l'upload de l'image: ${error.message}`,
                ),
              );
            }
            if (result) {
              resolve(result.secure_url);
            }
          },
        )
        .end(file);
    });
  }

  /**
   * Upload un fichier PDF ou brut depuis un buffer (utilisation côté serveur)
   * @param file - Buffer du fichier
   * @param folder - Dossier de destination
   * @param publicId - ID public optionnel
   * @returns URL sécurisée du fichier uploadé
   */
  async uploadRawFile(
    file: Buffer,
    folder: string,
    publicId?: string,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const uploadOptions = {
        folder,
        resource_type: 'raw' as const,
        public_id: publicId,
      };

      this.cloudinary.uploader
        .upload_stream(
          uploadOptions,
          (
            error: UploadApiErrorResponse | undefined,
            result: UploadApiResponse | undefined,
          ) => {
            if (error) {
              reject(
                new BadRequestException(
                  `Erreur lors de l'upload du fichier: ${error.message}`,
                ),
              );
            }
            if (result) {
              resolve(result.secure_url);
            }
          },
        )
        .end(file);
    });
  }

  /**
   * Supprime une image de Cloudinary
   * @param publicId - ID public de l'image (ex: 'avatars/user_123')
   * @returns Résultat de la suppression
   */
  async deleteImage(publicId: string): Promise<{ result: string }> {
    try {
      const result = await this.cloudinary.uploader.destroy(publicId);
      return result;
    } catch (error) {
      throw new BadRequestException(
        `Erreur lors de la suppression de l'image: ${error.message}`,
      );
    }
  }

  async deleteResourceFromUrl(
    url: string | null | undefined,
    resourceType: 'image' | 'raw' = 'image',
  ): Promise<void> {
    if (!url || !url.includes('cloudinary.com')) return;

    const publicId = this.extractPublicId(url, resourceType === 'raw');
    try {
      await this.cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
      });
    } catch (error) {
      throw new BadRequestException(
        `Erreur lors de la suppression de la ressource: ${error instanceof Error ? error.message : 'erreur inconnue'}`,
      );
    }
  }

  /**
   * Extrait le public_id d'une URL Cloudinary
   * @param url - URL complète de l'image Cloudinary
   * @returns Public ID (ex: 'avatars/user_123')
   */
  extractPublicId(url: string, preserveExtension = false): string {
    if (preserveExtension) {
      // A raw public_id is the whole path: its extension, if any, belongs to it.
      const rawId = url.match(/\/upload\/(?:v\d+\/)?([^?#]+)/)?.[1];
      if (!rawId) throw new BadRequestException('URL Cloudinary invalide');
      return rawId;
    }

    // URL format: https://res.cloudinary.com/{cloud_name}/image/upload/v{version}/{public_id}.{format}
    const matches = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[^.]+$/);
    if (!matches || !matches[1]) {
      throw new BadRequestException('URL Cloudinary invalide');
    }
    return matches[1];
  }

  /**
   * Extrait le public_id d'une image appartenant au cloud Cloudinary configuré.
   * Cette validation stricte est destinée aux URL reçues depuis le client.
   */
  extractManagedImagePublicId(url: string): string {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new BadRequestException('URL Cloudinary invalide');
    }

    const segments = parsedUrl.pathname.split('/').filter(Boolean);
    const configuredCloudName = this.cloudinary.config().cloud_name as string;

    if (
      parsedUrl.protocol !== 'https:' ||
      parsedUrl.hostname !== 'res.cloudinary.com' ||
      segments[0] !== configuredCloudName ||
      segments[1] !== 'image' ||
      segments[2] !== 'upload'
    ) {
      throw new BadRequestException(
        "L'URL doit appartenir au cloud Cloudinary configuré",
      );
    }

    const resourceSegments = segments.slice(3);
    if (/^v\d+$/.test(resourceSegments[0] ?? '')) {
      resourceSegments.shift();
    }

    const lastSegment = resourceSegments.at(-1);
    if (!lastSegment || !lastSegment.includes('.')) {
      throw new BadRequestException('URL Cloudinary invalide');
    }

    resourceSegments[resourceSegments.length - 1] = lastSegment.replace(
      /\.[^.]+$/,
      '',
    );

    return resourceSegments.join('/');
  }

  /**
   * Génère une URL transformée pour une image
   * @param publicId - ID public de l'image
   * @param transformations - Transformations à appliquer (width, height, crop, etc.)
   * @returns URL transformée
   */
  getTransformedUrl(
    publicId: string,
    transformations: Record<string, string | number>,
  ): string {
    return this.cloudinary.url(publicId, {
      ...transformations,
      secure: true,
    });
  }

  /**
   * Génère une URL pour un avatar avec transformations prédéfinies
   * @param publicId - ID public de l'avatar
   * @param size - Taille du cercle (défaut: 150)
   * @returns URL de l'avatar optimisé
   */
  getAvatarUrl(publicId: string, size: number = 150): string {
    return this.cloudinary.url(publicId, {
      width: size,
      height: size,
      crop: 'fill',
      gravity: 'face',
      radius: 'max',
      quality: 'auto',
      fetch_format: 'auto',
      secure: true,
    });
  }
}
