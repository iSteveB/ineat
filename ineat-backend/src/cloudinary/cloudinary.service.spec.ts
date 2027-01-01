import { BadRequestException } from '@nestjs/common';
import { CloudinaryService } from './cloudinary.service';

describe('CloudinaryService', () => {
  const cloudinary = {
    config: jest.fn().mockReturnValue({ cloud_name: 'ineat-cloud' }),
  };
  const service = new CloudinaryService(cloudinary as never, {} as never);

  describe('extractPublicId', () => {
    const base = 'https://res.cloudinary.com/ineat-cloud';

    it.each([
      ['raw/upload/v1/invoices/user-1/a1b2.pdf', 'invoices/user-1/a1b2.pdf'],
      ['raw/upload/v1/invoices/user-1/a1b2', 'invoices/user-1/a1b2'],
      ['raw/upload/invoices/user-1/a1b2?x=1.2', 'invoices/user-1/a1b2'],
    ])('keeps the whole path of a raw file: %s', (path, publicId) => {
      expect(service.extractPublicId(`${base}/${path}`, true)).toBe(publicId);
    });

    it('drops the extension of an image', () => {
      expect(
        service.extractPublicId(`${base}/image/upload/v1/avatars/u/a.jpg`),
      ).toBe('avatars/u/a');
    });

    it('rejects an URL without a file', () => {
      expect(() =>
        service.extractPublicId(`${base}/raw/upload/`, true),
      ).toThrow(BadRequestException);
    });
  });

  describe('extractManagedImagePublicId', () => {
    it('extracts an image public id from the configured cloud', () => {
      expect(
        service.extractManagedImagePublicId(
          'https://res.cloudinary.com/ineat-cloud/image/upload/v123/avatars/user-1/avatar.jpg',
        ),
      ).toBe('avatars/user-1/avatar');
    });

    it.each([
      'https://example.com/ineat-cloud/image/upload/v1/avatars/user-1/avatar.jpg',
      'https://res.cloudinary.com/another-cloud/image/upload/v1/avatars/user-1/avatar.jpg',
      'http://res.cloudinary.com/ineat-cloud/image/upload/v1/avatars/user-1/avatar.jpg',
    ])('rejects an unmanaged image URL: %s', (url) => {
      expect(() => service.extractManagedImagePublicId(url)).toThrow(
        BadRequestException,
      );
    });
  });
});
