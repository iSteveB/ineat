import { Module } from '@nestjs/common';
import { ProductsController } from './controllers/products.controller';
import { ProductsService } from './services/products.service';
import { BarcodeLookupService } from './services/barcode-lookup.service';
import { InvoiceModule } from '../invoice/invoice.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    PrismaModule, // Module Prisma pour l'accès à la base de données
    InvoiceModule, // Recherche Open Food Facts, partagée avec l'import de factures
  ],
  controllers: [
    ProductsController, // Controller gérant les requêtes HTTP pour les produits
  ],
  providers: [
    ProductsService, // Service contenant la logique métier des produits
    BarcodeLookupService, // Recherche d'un produit scanné
  ],
  exports: [
    ProductsService, // Exporter le service pour qu'il puisse être utilisé par d'autres modules
  ],
})
export class ProductsModule {}
