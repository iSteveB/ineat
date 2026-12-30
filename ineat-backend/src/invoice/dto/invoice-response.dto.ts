import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  InvoiceProcessingStage,
  InvoiceStatus,
} from '../../../prisma/generated/prisma/client';

class InvoiceItemProductCategoryResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiPropertyOptional()
  icon?: string | null;
}

class InvoiceItemProductResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  brand?: string | null;

  @ApiPropertyOptional()
  barcode?: string | null;

  @ApiPropertyOptional({ type: InvoiceItemProductCategoryResponseDto })
  category?: InvoiceItemProductCategoryResponseDto | null;
}

export class InvoiceItemResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  invoiceId: string;

  @ApiPropertyOptional()
  productId?: string | null;

  @ApiProperty()
  detectedName: string;

  @ApiProperty()
  quantity: number;

  @ApiPropertyOptional()
  unitPrice?: number | null;

  @ApiPropertyOptional()
  totalPrice?: number | null;

  @ApiProperty()
  confidence: number;

  @ApiProperty()
  validated: boolean;

  @ApiPropertyOptional()
  productCode?: string | null;

  @ApiPropertyOptional({ enum: ['FRESH', 'BULK', 'PACKAGED', 'UNKNOWN'] })
  productForm?: string | null;

  @ApiProperty()
  productFormConfirmed: boolean;

  @ApiPropertyOptional({
    enum: ['GTIN', 'STORE_REFERENCE', 'NONE', 'UNKNOWN'],
  })
  barcodeType?: string | null;

  @ApiPropertyOptional()
  category?: string | null;

  @ApiPropertyOptional()
  discount?: number | null;

  @ApiPropertyOptional()
  selectedEan?: string | null;

  @ApiProperty({ type: [String] })
  suggestedEans: string[];

  @ApiPropertyOptional()
  externalProductProvider?: string | null;

  @ApiPropertyOptional({
    enum: ['SKIPPED', 'FOUND', 'NOT_FOUND', 'INCOMPLETE', 'ERROR'],
  })
  externalProductStatus?: string | null;

  @ApiPropertyOptional()
  externalProductData?: Record<string, unknown> | null;

  @ApiPropertyOptional()
  externalProductError?: string | null;

  @ApiPropertyOptional({ type: InvoiceItemProductResponseDto })
  product?: InvoiceItemProductResponseDto | null;

  @ApiPropertyOptional()
  expiryDate?: string | null;

  @ApiPropertyOptional({ enum: ['MANUAL', 'ESTIMATED'] })
  expiryDateSource?: string | null;

  @ApiPropertyOptional()
  preservationCategory?: string | null;

  @ApiPropertyOptional()
  storageLocation?: string | null;

  @ApiPropertyOptional()
  notes?: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}

export class InvoiceResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiPropertyOptional({ nullable: true })
  pdfUrl: string | null;

  @ApiProperty({ enum: InvoiceStatus })
  status: InvoiceStatus;

  @ApiProperty({ enum: InvoiceProcessingStage })
  processingStage: InvoiceProcessingStage;

  @ApiProperty({ minimum: 0, maximum: 100 })
  processingProgress: number;

  @ApiProperty({ minimum: 1 })
  processingAttempt: number;

  @ApiPropertyOptional()
  stageStartedAt?: string | null;

  @ApiPropertyOptional()
  stageCompletedAt?: string | null;

  @ApiPropertyOptional()
  processingErrorCode?: string | null;

  @ApiPropertyOptional()
  merchantName?: string | null;

  @ApiPropertyOptional()
  totalAmount?: number | null;

  @ApiPropertyOptional()
  purchaseDate?: string | null;

  @ApiPropertyOptional()
  invoiceNumber?: string | null;

  @ApiPropertyOptional()
  orderNumber?: string | null;

  @ApiPropertyOptional()
  analysisProvider?: string | null;

  @ApiPropertyOptional()
  analysisConfidence?: number | null;

  @ApiPropertyOptional()
  processingTime?: number | null;

  @ApiPropertyOptional()
  errorMessage?: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;

  @ApiProperty({ type: [InvoiceItemResponseDto] })
  items: InvoiceItemResponseDto[];
}

export class DriveImportResponseDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty({ type: InvoiceResponseDto })
  data: InvoiceResponseDto;

  @ApiProperty()
  message: string;
}

export class PendingInvoiceResponseDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional({ nullable: true })
  merchantName: string | null;

  @ApiPropertyOptional({ nullable: true })
  purchaseDate: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiProperty({ minimum: 1 })
  pendingItemCount: number;
}
