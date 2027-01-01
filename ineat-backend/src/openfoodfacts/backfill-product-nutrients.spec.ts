import type { PrismaService } from '../prisma/prisma.service';
import {
  backfillProductNutrients,
  isLocalDatabase,
} from './backfill-product-nutrients';
import { WITHOUT_NUTRIENTS } from './openfoodfacts-nutrients';

describe('backfillProductNutrients', () => {
  it('fills only the products Open Food Facts has values for', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 'known', barcode: '3017624010701' },
      { id: 'unknown', barcode: '3270190119357' },
      { id: 'without-values', barcode: '3560070000000' },
    ]);
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const findByBarcode = jest
      .fn()
      .mockResolvedValueOnce({
        nutriments: { 'energy-kcal_100g': 539, fiber_100g: 0, salt_100g: 'x' },
      })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ nutriments: {} });

    await expect(
      backfillProductNutrients(
        { product: { findMany, updateMany } } as unknown as PrismaService,
        { findByBarcode },
      ),
    ).resolves.toEqual({ scanned: 3, updated: 1 });

    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'known', ...WITHOUT_NUTRIENTS },
      data: {
        nutrients: { energy: 539, fiber: 0 },
        updatedAt: expect.any(Date),
      },
    });
  });
});

describe('isLocalDatabase', () => {
  it.each([
    ['postgresql://u:p@localhost:5432/ineat', true],
    ['postgresql://u:p@127.0.0.1:5432/ineat', true],
    ['postgresql://u:p@db.example.com:5432/localhost', false],
    [undefined, false],
  ])('%s → %s', (url, expected) => {
    expect(isLocalDatabase(url)).toBe(expected);
  });
});
