import { Module } from '@nestjs/common';
import { InvoiceController } from './controllers/invoice.controller';
import { InvoiceAnalysisService } from './services/invoice-analysis.service';
import { InvoiceProductResolverService } from './services/invoice-product-resolver.service';
import { InvoiceProcessingStateService } from './services/invoice-processing-state.service';
import { InvoiceService } from './services/invoice.service';
import { InvoiceUploadService } from './services/invoice-upload.service';
import { InvoiceAnonymizationService } from './services/invoice-anonymization.service';
import { OpenFoodFactsInvoiceEnrichmentService } from './services/openfoodfacts-invoice-enrichment.service';
import { MockInvoiceAnalysisProvider } from './services/providers/mock-invoice-analysis.provider';
import { OpenAIInvoiceAnalysisProvider } from './services/providers/openai-invoice-analysis.provider';
import { CiqualReferenceService } from '../ciqual/ciqual-reference.service';
import { OpenFoodFactsModule } from '../openfoodfacts/openfoodfacts.module';

@Module({
  imports: [OpenFoodFactsModule],
  controllers: [InvoiceController],
  providers: [
    InvoiceService,
    InvoiceAnonymizationService,
    InvoiceUploadService,
    InvoiceAnalysisService,
    InvoiceProductResolverService,
    InvoiceProcessingStateService,
    OpenFoodFactsInvoiceEnrichmentService,
    CiqualReferenceService,
    MockInvoiceAnalysisProvider,
    OpenAIInvoiceAnalysisProvider,
  ],
  exports: [InvoiceService, OpenFoodFactsInvoiceEnrichmentService],
})
export class InvoiceModule {}
