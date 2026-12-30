import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Ecoscore,
  Novascore,
  NutritionalInfoDto,
  Nutriscore,
  UnitType,
} from '../../inventory/dto/add-manual-product.dto';

export class BarcodeProductDto {
  @ApiProperty({ description: 'Code-barres à enregistrer avec le produit' })
  barcode: string;

  @ApiProperty({
    description: 'Vrai quand le produit a déjà sa fiche dans InEat',
  })
  isKnown: boolean;

  @ApiPropertyOptional({ nullable: true })
  name: string | null;

  @ApiPropertyOptional({ nullable: true })
  brand: string | null;

  @ApiPropertyOptional({ nullable: true })
  imageUrl: string | null;

  @ApiProperty({ enum: UnitType })
  unitType: UnitType;

  @ApiPropertyOptional({ nullable: true, description: 'Slug de la catégorie' })
  category: string | null;

  @ApiPropertyOptional({ nullable: true })
  storageLocation: string | null;

  @ApiPropertyOptional({ enum: Nutriscore, nullable: true })
  nutriscore: `${Nutriscore}` | null;

  @ApiPropertyOptional({ enum: Ecoscore, nullable: true })
  ecoscore: `${Ecoscore}` | null;

  @ApiPropertyOptional({ enum: Novascore, nullable: true })
  novascore: `${Novascore}` | null;

  @ApiPropertyOptional({ nullable: true })
  ingredients: string | null;

  @ApiPropertyOptional({ type: NutritionalInfoDto, nullable: true })
  nutrients: NutritionalInfoDto | null;
}

export class BarcodeLookupDto {
  @ApiPropertyOptional({
    type: BarcodeProductDto,
    nullable: true,
    description: 'Absent quand le code-barres est inconnu',
  })
  product: BarcodeProductDto | null;
}
