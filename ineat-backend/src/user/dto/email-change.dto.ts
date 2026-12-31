import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, Matches } from 'class-validator';
import { normalizeAuthEmail } from '../../lib/auth-email';

export class RequestEmailChangeDto {
  @ApiProperty({ format: 'email', example: 'jean.dupont@example.com' })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? normalizeAuthEmail(value) : value,
  )
  @IsEmail({}, { message: 'Indiquez une adresse e-mail valide' })
  email!: string;
}

export class ConfirmEmailChangeDto {
  @ApiProperty({ example: '123456' })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.replace(/\s/g, '') : value,
  )
  @Matches(/^\d{6}$/, { message: 'Le code contient 6 chiffres' })
  code!: string;
}
