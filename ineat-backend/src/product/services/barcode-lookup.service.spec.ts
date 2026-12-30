import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { OpenFoodFactsInvoiceEnrichmentService } from '../../invoice/services/openfoodfacts-invoice-enrichment.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { BarcodeLookupService } from './barcode-lookup.service';

describe('BarcodeLookupService', () => {
  const findFirst = jest.fn();
  const lookupBarcode = jest.fn();
  const service = new BarcodeLookupService(
    { product: { findFirst } } as unknown as PrismaService,
    { lookupBarcode } as unknown as OpenFoodFactsInvoiceEnrichmentService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    findFirst.mockResolvedValue(null);
  });

  it('returns the InEat product without calling Open Food Facts', async () => {
    findFirst.mockResolvedValue({
      barcode: '3017624010701',
      name: 'Lait entier',
      brand: 'Ferme',
      imageUrl: null,
      unitType: 'L',
      nutriscore: 'B',
      ecoscore: null,
      novascore: null,
      Category: { slug: 'produits-laitiers' },
    });

    const { product } = await service.lookup('3017624010701');

    expect(product).toMatchObject({
      isKnown: true,
      name: 'Lait entier',
      unitType: 'L',
      category: 'produits-laitiers',
      storageLocation: 'Réfrigérateur',
    });
    expect(lookupBarcode).not.toHaveBeenCalled();
  });

  it('prefills an Open Food Facts product from its canonical tags', async () => {
    lookupBarcode.mockResolvedValue({
      status: 'FOUND',
      data: {
        name: ' Gâteau au chocolat ',
        categoriesTags: ['fr:gateaux'],
        raw: { categories_tags: ['en:snacks', 'en:sweet-snacks'] },
        nutriscore: 'E',
      },
    });

    await expect(service.lookup('3017624010701')).resolves.toMatchObject({
      product: {
        isKnown: false,
        name: 'Gâteau au chocolat',
        category: 'epicerie-sucree',
        storageLocation: 'Placard',
        unitType: 'UNIT',
        nutriscore: 'E',
      },
    });
  });

  it.each([
    [['en:canned-foods', 'en:vegetables'], 'epicerie-salee'],
    [['en:frozen-foods', 'en:vegetables'], 'surgeles'],
    [['en:beverages', 'en:dairies'], 'produits-laitiers'],
    [['en:meals'], null],
  ])('suggests a category for %j', async (tags, category) => {
    lookupBarcode.mockResolvedValue({
      status: 'FOUND',
      data: { name: 'Produit', raw: { categories_tags: tags } },
    });

    const { product } = await service.lookup('3017624010701');

    expect(product?.category).toBe(category);
  });

  it('looks up a 12-digit UPC code as an EAN-13', async () => {
    lookupBarcode.mockResolvedValue({ status: 'NOT_FOUND', data: null });

    await expect(service.lookup('012345678905')).resolves.toEqual({
      product: null,
    });

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { barcode: { in: ['0012345678905', '012345678905'] } },
      }),
    );
    expect(lookupBarcode).toHaveBeenCalledWith('0012345678905');
  });

  it('does not present a failed search as an unknown product', async () => {
    lookupBarcode.mockResolvedValue({ status: 'ERROR', data: null });

    await expect(service.lookup('3017624010701')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('rejects a value that is not a barcode', async () => {
    await expect(service.lookup('abc')).rejects.toThrow(BadRequestException);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
