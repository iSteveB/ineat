import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

export class ImportDriveInvoiceDto {
  @ApiPropertyOptional({
    description:
      "Référence de la facture chez l'enseigne. Un second envoi de la même référence renvoie la facture déjà importée.",
    example: 'carrefour:123456:DRIVE',
  })
  @IsOptional()
  @IsString()
  @Length(1, 191, { message: 'Référence de facture invalide' })
  externalReference?: string;
}
