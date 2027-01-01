import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { NutritionalInfoDto } from './add-manual-product.dto';

describe('NutritionalInfoDto', () => {
  it('garde les valeurs nulles de l’étiquette, comme 0 g de sucres', () => {
    const nutrients = plainToInstance(NutritionalInfoDto, {
      energy: '42.5',
      sugars: 0,
      salt: '0',
      fiber: '',
    });

    expect(nutrients).toMatchObject({ energy: 42.5, sugars: 0, salt: 0 });
    expect(nutrients.fiber).toBeUndefined();
    expect(validateSync(nutrients)).toHaveLength(0);
  });

  it('refuse une valeur négative ou illisible', () => {
    const nutrients = plainToInstance(NutritionalInfoDto, {
      fats: -1,
      proteins: 'beaucoup',
    });

    expect(validateSync(nutrients)).toHaveLength(2);
  });
});
