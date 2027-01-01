import {
  BadRequestException,
  Controller,
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CapabilityGuard } from '../../auth/guards/capability.guard';
import { SessionAuthGuard } from '../../auth/guards/session-auth.guard';
import { RequiresCapability } from '../../auth/decorators/requires-capability.decorator';
import {
  DriveImportResponseDto,
  InvoiceItemResponseDto,
  InvoiceResponseDto,
  PendingInvoiceResponseDto,
} from '../dto/invoice-response.dto';
import { ImportDriveInvoiceDto } from '../dto/import-drive-invoice.dto';
import { UpdateInvoiceItemDto } from '../dto/update-invoice-item.dto';
import {
  ValidateInvoiceDto,
  ValidateInvoiceResponseDto,
} from '../dto/validate-invoice.dto';
import { INVOICE_MAX_FILE_SIZE_BYTES } from '../services/invoice-upload.service';
import { InvoiceService, InvoiceUser } from '../services/invoice.service';

interface AuthenticatedRequest extends Request {
  user: InvoiceUser & {
    email: string;
  };
}

@ApiTags('Invoices')
@ApiBearerAuth()
@UseGuards(SessionAuthGuard, CapabilityGuard)
@RequiresCapability('canImportDrive')
@Controller('invoices')
export class InvoiceController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @Post('drive-import')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: INVOICE_MAX_FILE_SIZE_BYTES,
      },
      fileFilter: (_req, file, callback) => {
        if (file.mimetype !== 'application/pdf') {
          callback(
            new BadRequestException('Seules les factures PDF sont acceptées'),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Importer une facture Drive PDF',
    description:
      "Upload une facture Drive PDF, lance son analyse asynchrone et prépare les lignes à valider.",
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
        externalReference: { type: 'string' },
      },
      required: ['file'],
    },
  })
  @ApiResponse({
    status: HttpStatus.ACCEPTED,
    description: 'Facture acceptée et traitement démarré',
    type: DriveImportResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Fichier absent, invalide, trop lourd ou analyse impossible',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Accès Premium/Trial ou quota Drive insuffisant',
  })
  async importDriveInvoice(
    @Req() req: AuthenticatedRequest,
    @Body(new ValidationPipe({ transform: true, whitelist: true }))
    importDto: ImportDriveInvoiceDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<DriveImportResponseDto> {
    const invoice = await this.invoiceService.importDriveInvoice(
      req.user,
      file as Express.Multer.File,
      importDto.externalReference,
    );

    return {
      success: true,
      data: invoice,
      message: 'Facture Drive acceptée pour analyse',
    };
  }

  // Declared before ':id', which would otherwise match this path.
  @Get('pending')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lister les factures qui ont des lignes à valider' })
  @ApiResponse({ status: HttpStatus.OK, type: [PendingInvoiceResponseDto] })
  async listPendingInvoices(
    @Req() req: AuthenticatedRequest,
  ): Promise<PendingInvoiceResponseDto[]> {
    return this.invoiceService.listPendingInvoicesForUser(req.user.id);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Récupérer une facture importée',
    description:
      "Retourne une facture importée et ses lignes détectées pour l'utilisateur connecté.",
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Facture récupérée avec succès',
    type: InvoiceResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Facture non trouvée',
  })
  async getInvoice(
    @Req() req: AuthenticatedRequest,
    @Param('id') invoiceId: string,
  ): Promise<InvoiceResponseDto> {
    return this.invoiceService.getInvoiceForUser(req.user.id, invoiceId);
  }

  @Post(':id/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: "Relancer l'analyse interrompue d'une facture" })
  @ApiParam({ name: 'id', description: 'ID de la facture' })
  @ApiResponse({
    status: HttpStatus.ACCEPTED,
    description: 'Nouvelle tentative ajoutée à la file',
    type: InvoiceResponseDto,
  })
  async retryInvoice(
    @Req() req: AuthenticatedRequest,
    @Param('id') invoiceId: string,
  ): Promise<InvoiceResponseDto> {
    return this.invoiceService.retryInvoiceForUser(req.user.id, invoiceId);
  }

  @Post(':id/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer la liste de produits à ranger',
    description:
      "Clôt une facture analysée sans ajouter ses lignes restantes à l'inventaire.",
  })
  @ApiParam({ name: 'id', description: 'ID de la facture' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Liste supprimée' })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Facture en cours ou en échec',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Facture non trouvée',
  })
  async dismissInvoice(
    @Req() req: AuthenticatedRequest,
    @Param('id') invoiceId: string,
  ): Promise<void> {
    await this.invoiceService.dismissInvoiceForUser(req.user.id, invoiceId);
  }

  @Patch(':id/items/:itemId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Corriger une ligne de facture',
    description:
      "Met à jour une ligne détectée avant validation dans l'inventaire.",
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture',
  })
  @ApiParam({
    name: 'itemId',
    description: 'ID de la ligne de facture',
  })
  @ApiBody({ type: UpdateInvoiceItemDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Ligne de facture mise à jour',
    type: InvoiceItemResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Données invalides ou ligne déjà validée',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Facture ou ligne non trouvée',
  })
  async updateInvoiceItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') invoiceId: string,
    @Param('itemId') itemId: string,
    @Body(new ValidationPipe({ transform: true, whitelist: true }))
    updateDto: UpdateInvoiceItemDto,
  ): Promise<InvoiceItemResponseDto> {
    return this.invoiceService.updateInvoiceItemForUser(
      req.user.id,
      invoiceId,
      itemId,
      updateDto,
    );
  }

  @Post(':id/items/:itemId/retry-openfoodfacts')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Relancer la recherche OpenFoodFacts d’une ligne' })
  @ApiParam({ name: 'id', description: 'ID de la facture' })
  @ApiParam({ name: 'itemId', description: 'ID de la ligne de facture' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Recherche OpenFoodFacts relancée',
    type: InvoiceItemResponseDto,
  })
  async retryInvoiceItemOpenFoodFacts(
    @Req() req: AuthenticatedRequest,
    @Param('id') invoiceId: string,
    @Param('itemId') itemId: string,
  ): Promise<InvoiceItemResponseDto> {
    return this.invoiceService.retryInvoiceItemOpenFoodFactsForUser(
      req.user.id,
      invoiceId,
      itemId,
    );
  }

  @Post(':id/validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Valider les lignes de facture',
    description:
      "Crée les produits d'inventaire et les dépenses budget pour les lignes sélectionnées.",
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la facture',
  })
  @ApiBody({ type: ValidateInvoiceDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lignes de facture validées avec succès',
    type: ValidateInvoiceResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Facture non validable ou lignes incomplètes',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Facture ou ligne non trouvée',
  })
  async validateInvoice(
    @Req() req: AuthenticatedRequest,
    @Param('id') invoiceId: string,
    @Body(new ValidationPipe({ transform: true, whitelist: true }))
    validateDto: ValidateInvoiceDto,
  ): Promise<ValidateInvoiceResponseDto> {
    return this.invoiceService.validateInvoiceForUser(
      req.user.id,
      invoiceId,
      validateDto,
    );
  }
}
