import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import {
  InvoiceProcessingStage,
  InvoiceStatus,
} from '../../../prisma/generated/prisma/client';
import { InvoiceService, InvoiceUser } from './invoice.service';
import { InvoiceAnonymizationError } from './invoice-anonymization.service';

const finishBackgroundWork = () => new Promise(setImmediate);

describe('InvoiceService', () => {
  const tx = {
    invoice: {
      update: jest.fn(),
    },
    invoiceItem: {
      createMany: jest.fn(),
      deleteMany: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    product: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    category: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    inventoryItem: {
      create: jest.fn(),
    },
    budget: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    expense: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  const prisma = {
    invoice: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    invoiceItem: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    category: {
      findFirst: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const invoiceUploadService = {
    uploadInvoicePdf: jest.fn(),
  };

  const invoiceAnalysisService = {
    analyzePdf: jest.fn(),
  };

  const invoiceProductResolverService = {
    resolveItems: jest.fn(),
  };

  const invoiceProcessingStateService = {
    transition: jest.fn(),
  };

  const openFoodFactsInvoiceEnrichmentService = {
    enrichItems: jest.fn(),
    enrichItem: jest.fn(),
  };

  const ciqualReferenceService = {
    enrichItem: jest.fn((item) => item),
    matchInvoiceItem: jest.fn(() => null),
    source: jest.fn(() => ({ name: 'Anses CIQUAL', version: '2025-11-03' })),
  };

  const usageQuotaService = {
    assertCanConsume: jest.fn(),
    recordSuccessfulUsage: jest.fn(),
  };

  const queues = {
    add: jest.fn(),
  };

  const config = {
    get: jest.fn((key: string, fallback?: unknown) =>
      key === 'INVOICE_PROCESSING_MODE' ? 'sync' : fallback,
    ),
  };

  const cloudinary = {
    deleteResourceFromUrl: jest.fn().mockResolvedValue(undefined),
  };

  let service: InvoiceService;
  let loggerSpy: jest.SpyInstance;

  const user: InvoiceUser = {
    id: 'user-1',
    role: 'USER',
    subscriptionPlan: 'PREMIUM',
    subscriptionStatus: 'ACTIVE',
  };

  const file = {
    originalname: 'facture.pdf',
    mimetype: 'application/pdf',
    size: 1024,
    buffer: Buffer.from('%PDF-1.4'),
  } as Express.Multer.File;

  const createdInvoice = {
    id: 'invoice-1',
    userId: 'user-1',
    pdfUrl: 'https://res.cloudinary.com/demo/raw/upload/invoices/user-1.pdf',
    status: InvoiceStatus.PROCESSING,
    processingStage: InvoiceProcessingStage.UPLOADED,
    processingProgress: 10,
    processingAttempt: 1,
    stageStartedAt: new Date('2026-06-05T10:00:00.000Z'),
    stageCompletedAt: null,
    processingErrorCode: null,
    createdAt: new Date('2026-06-05T10:00:00.000Z'),
    updatedAt: new Date('2026-06-05T10:00:00.000Z'),
  };

  const completedInvoice = {
    ...createdInvoice,
    status: InvoiceStatus.COMPLETED,
    processingStage: InvoiceProcessingStage.READY_FOR_REVIEW,
    processingProgress: 100,
    stageCompletedAt: new Date('2026-06-05T10:00:10.000Z'),
    merchantName: 'Drive Démo',
    totalAmount: 4.5,
    purchaseDate: new Date('2026-06-05T00:00:00.000Z'),
    invoiceNumber: 'INV-1',
    orderNumber: 'ORD-1',
    analysisProvider: 'mock',
    analysisConfidence: 0.9,
    processingTime: 10,
    errorMessage: null,
    InvoiceItem: [
      {
        id: 'item-1',
        invoiceId: 'invoice-1',
        productId: null,
        detectedName: 'Pommes',
        quantity: 2,
        unitPrice: 2.25,
        totalPrice: 4.5,
        confidence: 0.93,
        validated: false,
        productCode: null,
        category: 'fruits-et-legumes',
        discount: null,
        selectedEan: null,
        suggestedEans: [],
        expiryDate: null,
        storageLocation: null,
        notes: null,
        createdAt: new Date('2026-06-05T10:00:00.000Z'),
        updatedAt: new Date('2026-06-05T10:00:00.000Z'),
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: jest
        .fn()
        .mockResolvedValue(
          Uint8Array.from(Buffer.from('%PDF-anonymized')).buffer,
        ),
    } as any);
    loggerSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    service = new InvoiceService(
      prisma as any,
      invoiceUploadService as any,
      invoiceAnalysisService as any,
      invoiceProductResolverService as any,
      invoiceProcessingStateService as any,
      openFoodFactsInvoiceEnrichmentService as any,
      ciqualReferenceService as any,
      usageQuotaService as any,
      queues as any,
      config as any,
      cloudinary as any,
    );
    prisma.$transaction.mockImplementation((callback) => callback(tx));
    tx.invoiceItem.count.mockResolvedValue(1);
    tx.category.findMany.mockResolvedValue([]);
    tx.category.findFirst.mockResolvedValue({
      id: 'category-1',
      slug: 'fruits-et-legumes',
    });
    tx.product.findUnique.mockResolvedValue(null);
    tx.product.findFirst.mockResolvedValue(null);
    tx.product.findMany.mockResolvedValue([]);
    tx.product.create.mockResolvedValue({
      id: 'product-1',
      name: 'Pommes',
      categoryId: 'category-1',
    });
    tx.inventoryItem.create.mockResolvedValue({
      id: 'inventory-item-1',
    });
    tx.budget.findFirst.mockResolvedValue({
      id: 'budget-1',
      amount: 300,
    });
    tx.budget.updateMany.mockResolvedValue({ count: 0 });
    tx.budget.create.mockResolvedValue({
      id: 'budget-created',
      amount: 300,
    });
    tx.expense.findMany.mockResolvedValue([]);
    tx.expense.findUnique.mockResolvedValue(null);
    tx.expense.create.mockResolvedValue({
      id: 'expense-1',
      amount: 4.5,
    });
    prisma.invoice.create.mockResolvedValue(createdInvoice);
    prisma.invoice.findFirst.mockResolvedValue(completedInvoice);
    prisma.invoiceItem.update.mockResolvedValue({
      ...completedInvoice.InvoiceItem[0],
      detectedName: 'Pommes bio',
      quantity: 3,
      totalPrice: 6.75,
      storageLocation: 'Réfrigérateur',
      updatedAt: new Date('2026-06-05T11:00:00.000Z'),
    });
    invoiceUploadService.uploadInvoicePdf.mockResolvedValue(
      createdInvoice.pdfUrl,
    );
    invoiceAnalysisService.analyzePdf.mockResolvedValue({
      provider: 'mock',
      confidence: 0.9,
      merchantName: 'Drive Démo',
      totalAmount: 4.5,
      purchaseDate: new Date('2026-06-05T00:00:00.000Z'),
      invoiceNumber: 'INV-1',
      orderNumber: 'ORD-1',
      rawData: { provider: 'mock' },
      items: [
        {
          detectedName: 'Pommes',
          quantity: 2,
          unitPrice: 2.25,
          totalPrice: 4.5,
          confidence: 0.93,
          category: 'fruits-et-legumes',
          storageLocation: 'Fruits et légumes',
        },
      ],
    });
    invoiceProductResolverService.resolveItems.mockImplementation(
      async (_tx, items) => items,
    );
    invoiceProcessingStateService.transition.mockResolvedValue({});
    queues.add.mockResolvedValue({});
    config.get.mockImplementation((key: string, fallback?: unknown) =>
      key === 'INVOICE_PROCESSING_MODE' ? 'sync' : fallback,
    );
    openFoodFactsInvoiceEnrichmentService.enrichItems.mockImplementation(
      async (items) =>
        items.map((item: any) => ({
          ...item,
          externalProductProvider: 'openfoodfacts',
          externalProductStatus: 'FOUND',
          externalProductData: {
            source: 'openfoodfacts',
            barcode: '3017624010701',
            name: item.detectedName,
          },
          externalProductError: null,
        })),
    );
  });

  afterEach(() => {
    loggerSpy.mockRestore();
  });

  it('importe une facture, crée les lignes et consomme le quota après analyse réussie', async () => {
    const result = await service.importDriveInvoice(user, file);
    await finishBackgroundWork();

    expect(usageQuotaService.assertCanConsume).toHaveBeenCalledWith(
      user,
      'DRIVE_IMPORT',
    );
    expect(invoiceUploadService.uploadInvoicePdf).toHaveBeenCalledWith(
      'user-1',
      file,
    );
    expect(prisma.invoice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-1',
          pdfUrl: createdInvoice.pdfUrl,
          status: InvoiceStatus.PROCESSING,
        }),
      }),
    );
    expect(tx.invoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'invoice-1' },
        data: expect.objectContaining({
          status: InvoiceStatus.COMPLETED,
          analysisProvider: 'mock',
        }),
      }),
    );
    expect(invoiceAnalysisService.analyzePdf).toHaveBeenCalledWith(
      createdInvoice.pdfUrl,
      Buffer.from('%PDF-anonymized'),
    );
    expect(global.fetch).toHaveBeenCalledWith(createdInvoice.pdfUrl);
    expect(invoiceProcessingStateService.transition).toHaveBeenCalledWith(
      'invoice-1',
      InvoiceProcessingStage.ANALYZING,
      { attempt: 1 },
    );
    expect(invoiceProcessingStateService.transition).toHaveBeenCalledWith(
      'invoice-1',
      InvoiceProcessingStage.ENRICHING,
    );
    expect(invoiceProcessingStateService.transition).toHaveBeenCalledWith(
      'invoice-1',
      InvoiceProcessingStage.READY_FOR_REVIEW,
    );
    expect(invoiceProductResolverService.resolveItems).toHaveBeenCalledWith(
      tx,
      [
        expect.objectContaining({
          detectedName: 'Pommes',
          externalProductStatus: 'FOUND',
        }),
      ],
    );
    expect(tx.invoiceItem.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          invoiceId: 'invoice-1',
          detectedName: 'Pommes',
          totalPrice: 4.5,
          storageLocation: 'Fruits et légumes',
          externalProductProvider: 'openfoodfacts',
          externalProductStatus: 'FOUND',
        }),
      ],
    });
    expect(usageQuotaService.recordSuccessfulUsage).toHaveBeenCalledWith(
      user,
      'DRIVE_IMPORT',
      expect.any(Date),
      'invoice:invoice-1',
    );
    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('invoice_analysis_completed'),
    );
    expect(result).toMatchObject({
      id: 'invoice-1',
      status: InvoiceStatus.COMPLETED,
      items: [
        {
          id: 'item-1',
          detectedName: 'Pommes',
        },
      ],
    });
  });

  it('met la facture en file et répond sans appeler le provider en mode BullMQ', async () => {
    config.get.mockImplementation((key: string, fallback?: unknown) =>
      key === 'INVOICE_PROCESSING_MODE' ? 'bullmq' : fallback,
    );

    const result = await service.importDriveInvoice(user, file);

    expect(invoiceProcessingStateService.transition).toHaveBeenCalledWith(
      'invoice-1',
      InvoiceProcessingStage.QUEUED,
    );
    expect(queues.add).toHaveBeenCalledWith(
      'invoice-analysis',
      'analyze',
      { invoiceId: 'invoice-1', userId: 'user-1' },
      { jobId: 'invoice-1' },
    );
    expect(invoiceAnalysisService.analyzePdf).not.toHaveBeenCalled();
    expect(result).toMatchObject({ id: 'invoice-1' });
  });

  it('supprime le PDF anonymisé si la création de l’import échoue', async () => {
    prisma.invoice.create.mockRejectedValueOnce(new Error('database down'));

    await expect(service.importDriveInvoice(user, file)).rejects.toThrow(
      'database down',
    );

    expect(cloudinary.deleteResourceFromUrl).toHaveBeenCalledWith(
      createdInvoice.pdfUrl,
      'raw',
    );
  });

  it('classe en échec un import impossible à mettre en file', async () => {
    config.get.mockImplementation((key: string, fallback?: unknown) =>
      key === 'INVOICE_PROCESSING_MODE' ? 'bullmq' : fallback,
    );
    queues.add.mockRejectedValueOnce(new Error('redis down'));

    await expect(service.importDriveInvoice(user, file)).rejects.toThrow(
      'redis down',
    );

    expect(invoiceProcessingStateService.transition).toHaveBeenLastCalledWith(
      'invoice-1',
      InvoiceProcessingStage.FAILED,
      { errorCode: 'QUEUE_FAILED' },
    );
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 'invoice-1' },
      data: expect.objectContaining({ status: InvoiceStatus.FAILED }),
    });
  });

  it('télécharge le PDF pour une facture en file et consomme le quota de façon idempotente', async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...createdInvoice,
      processingStage: InvoiceProcessingStage.QUEUED,
    });
    prisma.user.findUnique.mockResolvedValue(user);

    await service.processQueuedInvoice('invoice-1', 'user-1', 2);

    expect(invoiceProcessingStateService.transition).toHaveBeenCalledWith(
      'invoice-1',
      InvoiceProcessingStage.ANALYZING,
      { attempt: 2 },
    );
    expect(invoiceAnalysisService.analyzePdf).toHaveBeenCalledWith(
      createdInvoice.pdfUrl,
      expect.any(Buffer),
    );
    expect(global.fetch).toHaveBeenCalledWith(createdInvoice.pdfUrl);
    expect(usageQuotaService.recordSuccessfulUsage).toHaveBeenCalledWith(
      user,
      'DRIVE_IMPORT',
      expect.any(Date),
      'invoice:invoice-1',
    );
  });

  it("ne consomme pas le quota si l'analyse échoue", async () => {
    invoiceAnalysisService.analyzePdf.mockRejectedValue(
      new Error('provider down'),
    );

    await service.importDriveInvoice(user, file);
    await finishBackgroundWork();

    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 'invoice-1' },
      data: expect.objectContaining({
        status: InvoiceStatus.FAILED,
        errorMessage: "La facture n'a pas pu être analysée",
      }),
    });
    expect(invoiceProcessingStateService.transition).toHaveBeenCalledWith(
      'invoice-1',
      InvoiceProcessingStage.FAILED,
      { attempt: 1, errorCode: 'ERROR' },
    );
    expect(usageQuotaService.recordSuccessfulUsage).not.toHaveBeenCalled();
    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('invoice_analysis_failed'),
    );
    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('provider down'),
    );
  });

  it("masque les erreurs techniques d'upload sans créer de facture", async () => {
    invoiceUploadService.uploadInvoicePdf.mockRejectedValue(
      new Error('cloudinary api secret leaked'),
    );

    await expect(service.importDriveInvoice(user, file)).rejects.toThrow(
      "La facture n'a pas pu être chargée",
    );

    expect(prisma.invoice.create).not.toHaveBeenCalled();
    expect(usageQuotaService.recordSuccessfulUsage).not.toHaveBeenCalled();
    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('invoice_import_upload_failed'),
    );
  });

  it("bloque explicitement l'import si l'anonymisation échoue", async () => {
    invoiceUploadService.uploadInvoicePdf.mockRejectedValue(
      new InvoiceAnonymizationError('internal anonymizer details'),
    );

    await expect(service.importDriveInvoice(user, file)).rejects.toThrow(
      "La facture n'a pas pu être anonymisée de manière sûre",
    );

    expect(prisma.invoice.create).not.toHaveBeenCalled();
    expect(usageQuotaService.recordSuccessfulUsage).not.toHaveBeenCalled();
  });

  it("masque aussi les BadRequest techniques du provider d'analyse", async () => {
    invoiceAnalysisService.analyzePdf.mockRejectedValue(
      new BadRequestException('provider private payload'),
    );

    await service.importDriveInvoice(user, file);
    await finishBackgroundWork();

    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 'invoice-1' },
      data: expect.objectContaining({
        errorMessage: "La facture n'a pas pu être analysée",
      }),
    });
  });

  it('répond sans attendre la fin de l’analyse', async () => {
    invoiceAnalysisService.analyzePdf.mockReturnValue(new Promise(() => {}));

    await expect(service.importDriveInvoice(user, file)).resolves.toMatchObject(
      { id: 'invoice-1' },
    );
  });

  it('ne consomme pas le quota si l’enregistrement des produits échoue', async () => {
    prisma.$transaction.mockRejectedValue(new Error('column missing'));

    await service.importDriveInvoice(user, file);
    await finishBackgroundWork();

    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 'invoice-1' },
      data: expect.objectContaining({ status: InvoiceStatus.FAILED }),
    });
    expect(usageQuotaService.recordSuccessfulUsage).not.toHaveBeenCalled();
  });

  it('renvoie la facture déjà importée pour une même référence', async () => {
    prisma.invoice.findUnique.mockResolvedValueOnce({
      id: 'invoice-1',
      status: InvoiceStatus.COMPLETED,
      updatedAt: new Date('2026-06-05T10:00:00.000Z'),
    });

    const result = await service.importDriveInvoice(user, file, 'carrefour:1');

    expect(prisma.invoice.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId_externalReference: {
            userId: 'user-1',
            externalReference: 'carrefour:1',
          },
        },
      }),
    );
    expect(result).toMatchObject({ id: 'invoice-1' });
    expect(usageQuotaService.assertCanConsume).not.toHaveBeenCalled();
    expect(invoiceUploadService.uploadInvoicePdf).not.toHaveBeenCalled();
  });

  it.each([
    ['en échec', InvoiceStatus.FAILED, 0],
    ['abandonné', InvoiceStatus.PROCESSING, 60 * 60_000],
  ])(
    'reprend une référence dont l’import est %s',
    async (_label, status, ageMs) => {
      prisma.invoice.findUnique.mockResolvedValueOnce({
        id: 'invoice-old',
        status,
        updatedAt: new Date(Date.now() - ageMs),
      });

      await service.importDriveInvoice(user, file, 'carrefour:1');

      expect(prisma.invoice.update).toHaveBeenCalledWith({
        where: { id: 'invoice-old' },
        data: { externalReference: null },
      });
      expect(prisma.invoice.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ externalReference: 'carrefour:1' }),
      });
    },
  );

  it('liste les factures analysées qui ont encore des lignes à valider', async () => {
    prisma.invoice.findMany.mockResolvedValueOnce([
      { ...completedInvoice, _count: { InvoiceItem: 3 } },
    ]);

    await expect(service.listPendingInvoicesForUser('user-1')).resolves.toEqual(
      [
        {
          id: 'invoice-1',
          merchantName: 'Drive Démo',
          purchaseDate: '2026-06-05T00:00:00.000Z',
          createdAt: '2026-06-05T10:00:00.000Z',
          pendingItemCount: 3,
        },
      ],
    );
    expect(prisma.invoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user-1',
          status: InvoiceStatus.COMPLETED,
          InvoiceItem: { some: { validated: false } },
        },
      }),
    );
  });

  it.each([
    [true, 1],
    [false, 0],
  ])(
    'ajoute un produit à la fiche incomplète seulement après un choix (%s)',
    async (productFormConfirmed, expectedCalls) => {
      prisma.invoice.findFirst.mockResolvedValue({
        ...completedInvoice,
        InvoiceItem: [
          {
            ...completedInvoice.InvoiceItem[0],
            externalProductStatus: 'INCOMPLETE',
            productFormConfirmed,
          },
        ],
      });

      await service
        .validateInvoiceForUser('user-1', 'invoice-1', {
          invoiceItemIds: ['item-1'],
        })
        .catch(() => undefined);

      expect(tx.inventoryItem.create).toHaveBeenCalledTimes(expectedCalls);
    },
  );

  it("récupère uniquement une facture appartenant à l'utilisateur", async () => {
    await service.getInvoiceForUser('user-1', 'invoice-1');

    expect(prisma.invoice.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'invoice-1',
          userId: 'user-1',
        },
      }),
    );
  });

  it('relance une facture en échec avec un nouvel identifiant de job', async () => {
    prisma.invoice.findFirst
      .mockResolvedValueOnce({
        ...createdInvoice,
        status: InvoiceStatus.FAILED,
        processingStage: InvoiceProcessingStage.FAILED,
        processingAttempt: 2,
      })
      .mockResolvedValueOnce(completedInvoice);

    await service.retryInvoiceForUser('user-1', 'invoice-1');

    expect(invoiceProcessingStateService.transition).toHaveBeenCalledWith(
      'invoice-1',
      InvoiceProcessingStage.QUEUED,
      { attempt: 3 },
    );
    expect(queues.add).toHaveBeenCalledWith(
      'invoice-analysis',
      'analyze',
      { invoiceId: 'invoice-1', userId: 'user-1' },
      { jobId: 'invoice-1:attempt:3' },
    );
  });

  it("refuse de relancer une facture qui n'est pas en échec", async () => {
    await expect(
      service.retryInvoiceForUser('user-1', 'invoice-1'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(queues.add).not.toHaveBeenCalled();
  });

  it("refuse la validation d'une facture appartenant à un autre utilisateur", async () => {
    prisma.invoice.findFirst.mockResolvedValue(null);

    await expect(
      service.validateInvoiceForUser('user-2', 'invoice-1', {
        invoiceItemIds: ['item-1'],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('corrige une ligne de facture non validée', async () => {
    prisma.category.findFirst.mockResolvedValue({
      id: 'category-1',
      slug: 'fruits-et-legumes',
    });

    const result = await service.updateInvoiceItemForUser(
      'user-1',
      'invoice-1',
      'item-1',
      {
        detectedName: ' Pommes bio ',
        quantity: 3,
        totalPrice: 6.75,
        category: 'fruits-et-legumes',
        productForm: 'FRESH',
        storageLocation: ' Réfrigérateur ',
      },
    );

    expect(prisma.invoice.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'invoice-1',
          userId: 'user-1',
        },
        include: {
          InvoiceItem: expect.objectContaining({
            where: { id: 'item-1' },
            take: 1,
          }),
        },
      }),
    );
    expect(prisma.invoiceItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: expect.objectContaining({
        detectedName: 'Pommes bio',
        quantity: 3,
        totalPrice: 6.75,
        category: 'fruits-et-legumes',
        productForm: 'FRESH',
        productFormConfirmed: true,
        storageLocation: 'Réfrigérateur',
      }),
      include: {
        Product: {
          include: {
            Category: true,
          },
        },
      },
    });
    expect(result).toMatchObject({
      id: 'item-1',
      detectedName: 'Pommes bio',
      quantity: 3,
      totalPrice: 6.75,
    });
  });

  it('retire la date de péremption d’une ligne', async () => {
    prisma.invoice.findFirst.mockResolvedValue(completedInvoice);

    await service.updateInvoiceItemForUser('user-1', 'invoice-1', 'item-1', {
      expiryDate: null,
    });

    expect(prisma.invoiceItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ expiryDate: null }),
      }),
    );
  });

  it('relance une recherche OpenFoodFacts en erreur pour une ligne', async () => {
    const failedItem = {
      ...completedInvoice.InvoiceItem[0],
      externalProductStatus: 'ERROR',
      selectedEan: '3564700012345',
      Product: null,
    };
    const enrichedItem = {
      ...failedItem,
      externalProductStatus: 'FOUND',
      externalProductProvider: 'openfoodfacts',
      externalProductData: {
        source: 'openfoodfacts',
        barcode: '3564700012345',
        name: 'Pommes',
      },
      externalProductError: null,
    };
    prisma.invoiceItem.findFirst.mockResolvedValue(failedItem);
    openFoodFactsInvoiceEnrichmentService.enrichItem.mockResolvedValue(
      enrichedItem,
    );
    prisma.invoiceItem.update.mockResolvedValue(enrichedItem);

    const result = await service.retryInvoiceItemOpenFoodFactsForUser(
      'user-1',
      'invoice-1',
      'item-1',
    );

    expect(openFoodFactsInvoiceEnrichmentService.enrichItem).toHaveBeenCalled();
    expect(prisma.invoiceItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'item-1' },
        data: expect.objectContaining({ externalProductStatus: 'FOUND' }),
      }),
    );
    expect(result.externalProductStatus).toBe('FOUND');
  });

  it('refuse une catégorie qui ne vient pas de la liste interne', async () => {
    prisma.category.findFirst.mockResolvedValue(null);

    await expect(
      service.updateInvoiceItemForUser('user-1', 'invoice-1', 'item-1', {
        category: 'categorie-inventee',
      }),
    ).rejects.toThrow("La catégorie sélectionnée n'est pas valide");

    expect(prisma.invoiceItem.update).not.toHaveBeenCalled();
  });

  it('refuse un lieu de stockage hors liste interne', async () => {
    await expect(
      service.updateInvoiceItemForUser('user-1', 'invoice-1', 'item-1', {
        storageLocation: 'Garage',
      }),
    ).rejects.toThrow("Le lieu de stockage sélectionné n'est pas valide");

    expect(prisma.invoiceItem.update).not.toHaveBeenCalled();
  });

  it('recalcule le total depuis la quantité entière et le prix unitaire', async () => {
    prisma.invoiceItem.update.mockResolvedValueOnce({
      ...completedInvoice.InvoiceItem[0],
      quantity: 4,
      unitPrice: 1.99,
      totalPrice: 7.96,
      updatedAt: new Date('2026-06-05T11:00:00.000Z'),
    });

    const result = await service.updateInvoiceItemForUser(
      'user-1',
      'invoice-1',
      'item-1',
      {
        quantity: 4,
        unitPrice: 1.99,
      },
    );

    expect(prisma.invoiceItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          quantity: 4,
          unitPrice: 1.99,
          totalPrice: 7.96,
        }),
      }),
    );
    expect(result).toMatchObject({
      quantity: 4,
      unitPrice: 1.99,
      totalPrice: 7.96,
    });
  });

  it("refuse la correction d'une facture non propriétaire ou inconnue", async () => {
    prisma.invoice.findFirst.mockResolvedValue(null);

    await expect(
      service.updateInvoiceItemForUser('user-2', 'invoice-1', 'item-1', {
        detectedName: 'Pommes',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.invoiceItem.update).not.toHaveBeenCalled();
  });

  it('refuse une ligne déjà validée', async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      InvoiceItem: [
        {
          ...completedInvoice.InvoiceItem[0],
          validated: true,
        },
      ],
    });

    await expect(
      service.updateInvoiceItemForUser('user-1', 'invoice-1', 'item-1', {
        totalPrice: 10,
      }),
    ).rejects.toThrow('Une ligne déjà validée ne peut plus être corrigée');

    expect(prisma.invoiceItem.update).not.toHaveBeenCalled();
  });

  it('refuse un nom détecté vide', async () => {
    await expect(
      service.updateInvoiceItemForUser('user-1', 'invoice-1', 'item-1', {
        detectedName: '   ',
      }),
    ).rejects.toThrow('Le nom détecté est obligatoire');

    expect(prisma.invoiceItem.update).not.toHaveBeenCalled();
  });

  it("valide une ligne vers l'inventaire et le budget", async () => {
    tx.invoiceItem.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);

    const result = await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Pommes',
          categoryId: 'category-1',
          unitType: 'UNIT',
        }),
      }),
    );
    expect(tx.inventoryItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        productId: 'product-1',
        quantity: 2,
        purchasePrice: 4.5,
      }),
    });
    expect(tx.expense.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        budgetId: 'budget-1',
        amount: 4.5,
        source: 'Facture Drive',
        invoiceId: 'invoice-1',
        invoiceItemId: 'item-1',
      }),
    });
    expect(tx.invoiceItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: expect.objectContaining({
        productId: 'product-1',
        validated: true,
      }),
    });
    expect(tx.invoice.update).toHaveBeenLastCalledWith({
      where: { id: 'invoice-1' },
      data: expect.objectContaining({
        status: InvoiceStatus.VALIDATED,
      }),
    });
    expect(result).toMatchObject({
      validatedItemCount: 1,
      skippedItemCount: 0,
      inventoryItemCount: 1,
      expenseCount: 1,
      totalBudgetAmount: 4.5,
    });
  });

  it('précharge les dépendances et applique un timeout explicite pour plusieurs lignes', async () => {
    const secondItem = {
      ...completedInvoice.InvoiceItem[0],
      id: 'item-2',
      detectedName: 'Poires',
      totalPrice: 3.5,
    };
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      totalAmount: 8,
      InvoiceItem: [completedInvoice.InvoiceItem[0], secondItem],
    });
    tx.category.findMany.mockResolvedValue([
      { id: 'category-1', slug: 'fruits-et-legumes' },
    ]);
    tx.invoiceItem.count.mockResolvedValueOnce(2).mockResolvedValueOnce(2);
    tx.product.create
      .mockResolvedValueOnce({
        id: 'product-1',
        name: 'Pommes',
        barcode: null,
        categoryId: 'category-1',
      })
      .mockResolvedValueOnce({
        id: 'product-2',
        name: 'Poires',
        barcode: null,
        categoryId: 'category-1',
      });
    tx.expense.create
      .mockResolvedValueOnce({ id: 'expense-1', amount: 4.5 })
      .mockResolvedValueOnce({ id: 'expense-2', amount: 3.5 });

    const result = await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1', 'item-2'],
    });

    expect(tx.category.findMany).toHaveBeenCalledTimes(1);
    expect(tx.category.findFirst).not.toHaveBeenCalled();
    expect(tx.expense.findMany).toHaveBeenCalledWith({
      where: { invoiceItemId: { in: ['item-1', 'item-2'] } },
    });
    expect(tx.expense.findUnique).not.toHaveBeenCalled();
    expect(tx.budget.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 15_000,
    });
    expect(result).toMatchObject({
      validatedItemCount: 2,
      inventoryItemCount: 2,
      expenseCount: 2,
      totalBudgetAmount: 8,
    });
    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('"event":"invoice_validation_completed"'),
    );
  });

  it("crée un budget mensuel pour la date de facture avant d'ajouter la dépense", async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      purchaseDate: new Date('2024-09-17T00:00:00.000Z'),
    });
    tx.invoiceItem.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    tx.budget.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 'budget-current',
      amount: 450,
    });
    tx.budget.create.mockResolvedValue({
      id: 'budget-september-2024',
      amount: 450,
    });

    const result = await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });
    const expectedPeriodStart = new Date(2024, 8, 1, 0, 0, 0, 0);
    const expectedPeriodEnd = new Date(2024, 9, 0, 23, 59, 59, 999);

    expect(tx.budget.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        OR: [
          {
            periodStart: {
              gte: expectedPeriodStart,
              lte: expectedPeriodEnd,
            },
          },
          {
            periodEnd: {
              gte: expectedPeriodStart,
              lte: expectedPeriodEnd,
            },
          },
          {
            AND: [
              { periodStart: { lte: expectedPeriodStart } },
              { periodEnd: { gte: expectedPeriodEnd } },
            ],
          },
        ],
      },
      data: {
        isActive: false,
      },
    });
    expect(tx.budget.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        amount: 450,
        periodStart: expectedPeriodStart,
        periodEnd: expectedPeriodEnd,
        isActive: true,
      }),
    });
    expect(tx.expense.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        budgetId: 'budget-september-2024',
        amount: 4.5,
        invoiceId: 'invoice-1',
        invoiceItemId: 'item-1',
      }),
    });
    expect(result).toMatchObject({
      expenseCount: 1,
      totalBudgetAmount: 4.5,
    });
  });

  it("crée une dépense en attente lorsqu'aucun budget de référence n'existe", async () => {
    tx.budget.findFirst.mockResolvedValue(null);

    const result = await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.inventoryItem.create).toHaveBeenCalledTimes(1);
    expect(tx.expense.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        budgetId: null,
        status: 'PENDING_BUDGET',
        amount: 4.5,
      }),
    });
    expect(result).toMatchObject({
      validatedItemCount: 1,
      inventoryItemCount: 1,
      expenseCount: 0,
      totalBudgetAmount: 0,
      pendingExpenseCount: 1,
      pendingBudgetAmount: 4.5,
      requiresBudget: true,
    });
  });

  it("utilise la date de création si la date d'achat est absente", async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      purchaseDate: null,
    });

    await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.inventoryItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        purchaseDate: completedInvoice.createdAt,
      }),
    });
    expect(tx.expense.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        date: completedInvoice.createdAt,
      }),
    });
  });

  it('utilise productCode à la validation si selectedEan est invalide', async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      InvoiceItem: [
        {
          ...completedInvoice.InvoiceItem[0],
          selectedEan: 'invalide',
          productCode: '3564700012345',
        },
      ],
    });
    tx.product.findUnique.mockResolvedValue({
      id: 'product-existing',
      name: 'Pommes',
      barcode: '3564700012345',
      Category: { id: 'category-1', slug: 'fruits-et-legumes' },
    });
    tx.product.update.mockImplementation(({ data }) => ({
      id: 'product-existing',
      name: 'Pommes',
      ...data,
    }));

    await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.product.findUnique).toHaveBeenCalledWith({
      where: { barcode: '3564700012345' },
      include: { Category: true },
    });
    expect(tx.inventoryItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ productId: 'product-existing' }),
    });
  });

  it('crée le produit avec les données enrichies OpenFoodFacts à la validation', async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      InvoiceItem: [
        {
          ...completedInvoice.InvoiceItem[0],
          detectedName: 'AUCHAN Crème fluide entière 30% MG UHT 3x20cl',
          selectedEan: '3596710511220',
          productCode: '3596710511220',
          externalProductData: {
            source: 'openfoodfacts',
            barcode: '3596710511220',
            name: 'Crème fluide entière 30% MG UHT 3x20cl',
            brand: 'Auchan',
            quantity: '3 x 20 cl',
            imageUrl: 'https://images.example/creme.jpg',
            nutriscore: 'D',
            ecoscore: 'C',
            novascore: 'GROUP_3',
            ingredients: 'Crème entière UHT',
            nutrients: {
              energy: 287,
              carbohydrates: 3.2,
              sugars: 3.2,
              proteins: 2.1,
              fats: 30,
              saturatedFats: 19,
              fiber: 0,
              salt: 0.08,
            },
          },
        },
      ],
    });

    await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Crème fluide entière 30% MG UHT 3x20cl',
          brand: 'Auchan',
          barcode: '3596710511220',
          nutriscore: 'D',
          ecoscore: 'C',
          novascore: 'GROUP_3',
          ingredients: 'Crème entière UHT',
          imageUrl: 'https://images.example/creme.jpg',
          externalId: '3596710511220',
          nutrients: {
            energy: 287,
            carbohydrates: 3.2,
            sugars: 3.2,
            proteins: 2.1,
            fats: 30,
            saturatedFats: 19,
            fiber: 0,
            salt: 0.08,
          },
        }),
      }),
    );
  });

  it('réutilise le produit existant si la ligne contient un productId', async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      InvoiceItem: [
        {
          ...completedInvoice.InvoiceItem[0],
          productId: 'product-existing',
        },
      ],
    });
    tx.product.findUnique.mockResolvedValue({
      id: 'product-existing',
      name: 'Pommes',
    });

    await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.product.findUnique).toHaveBeenCalledWith({
      where: { id: 'product-existing' },
      include: { Category: true },
    });
    expect(tx.product.create).not.toHaveBeenCalled();
    expect(tx.inventoryItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        productId: 'product-existing',
      }),
    });
  });

  it('met à jour un produit existant avec les données OpenFoodFacts', async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      InvoiceItem: [
        {
          ...completedInvoice.InvoiceItem[0],
          productId: 'product-existing',
          externalProductData: {
            source: 'openfoodfacts',
            barcode: '3017624010701',
            name: 'Pâte à tartiner aux noisettes',
            brand: 'Ferrero',
            imageUrl: 'https://images.example/nutella.jpg',
            nutriscore: 'E',
            ecoscore: 'D',
            ingredients: 'Sucre, huile de palme, noisettes',
            nutrients: {
              energy: 539,
              fats: 30.9,
            },
          },
        },
      ],
    });
    tx.product.findUnique.mockResolvedValue({
      id: 'product-existing',
      name: 'Ancien nom',
      brand: 'Ancienne marque',
      barcode: null,
      imageUrl: 'https://images.example/old.jpg',
      nutriscore: 'A',
      ecoscore: null,
      novascore: null,
      ingredients: 'Ancienne composition',
      nutrients: { energy: 100 },
      externalId: null,
    });
    tx.product.update.mockResolvedValue({
      id: 'product-existing',
      name: 'Pâte à tartiner aux noisettes',
      brand: 'Ferrero',
      barcode: '3017624010701',
    });

    await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.product.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'product-existing' },
        data: expect.objectContaining({
          barcode: '3017624010701',
          name: 'Pâte à tartiner aux noisettes',
          brand: 'Ferrero',
          imageUrl: 'https://images.example/nutella.jpg',
          nutriscore: 'E',
          ecoscore: 'D',
          ingredients: 'Sucre, huile de palme, noisettes',
          externalId: '3017624010701',
          nutrients: {
            energy: 539,
            fats: 30.9,
          },
        }),
        include: { Category: true },
      }),
    );
    expect(tx.product.create).not.toHaveBeenCalled();
  });

  it('sauvegarde les données OpenFoodFacts brutes dans un nouveau produit', async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      InvoiceItem: [
        {
          ...completedInvoice.InvoiceItem[0],
          selectedEan: '3596710511220',
          productCode: '3596710511220',
          externalProductData: {
            raw: {
              code: '3596710511220',
              product_name_fr: 'Crème fluide entière 30% MG UHT 3x20cl',
              brands: 'Auchan',
              image_front_url: 'https://images.example/creme.jpg',
              nutriscore_grade: 'd',
              ecoscore_grade: 'c',
              nova_group: 3,
              ingredients_text_fr: 'Crème entière UHT',
              nutriments: {
                'energy-kcal_100g': '287',
                fat_100g: '30',
                'saturated-fat_100g': '19',
                salt_100g: '0.08',
              },
            },
          },
        },
      ],
    });

    await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Crème fluide entière 30% MG UHT 3x20cl',
          brand: 'Auchan',
          barcode: '3596710511220',
          nutriscore: 'D',
          ecoscore: 'C',
          novascore: 'GROUP_3',
          ingredients: 'Crème entière UHT',
          imageUrl: 'https://images.example/creme.jpg',
          externalId: '3596710511220',
          nutrients: {
            energy: 287,
            fats: 30,
            saturatedFats: 19,
            salt: 0.08,
          },
        }),
      }),
    );
    expect(tx.inventoryItem.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        productId: 'product-1',
      }),
    });
  });

  it('ignore une ligne déjà validée pour rendre le retry idempotent', async () => {
    tx.expense.findMany.mockResolvedValue([
      {
        id: 'expense-existing',
        invoiceItemId: 'item-1',
        amount: 4.5,
      },
    ]);
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      InvoiceItem: [
        {
          ...completedInvoice.InvoiceItem[0],
          validated: true,
        },
      ],
    });

    const result = await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.inventoryItem.create).not.toHaveBeenCalled();
    expect(tx.expense.create).not.toHaveBeenCalled();
    expect(tx.invoiceItem.update).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      validatedItemCount: 0,
      skippedItemCount: 1,
      inventoryItemCount: 0,
      expenseCount: 0,
    });
  });

  it('répare une ligne déjà validée sans dépense budget', async () => {
    prisma.invoice.findFirst.mockResolvedValue({
      ...completedInvoice,
      InvoiceItem: [
        {
          ...completedInvoice.InvoiceItem[0],
          validated: true,
        },
      ],
    });

    const result = await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.inventoryItem.create).not.toHaveBeenCalled();
    expect(tx.invoiceItem.update).not.toHaveBeenCalled();
    expect(tx.expense.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        budgetId: 'budget-1',
        amount: 4.5,
        invoiceId: 'invoice-1',
        invoiceItemId: 'item-1',
      }),
    });
    expect(result).toMatchObject({
      validatedItemCount: 0,
      skippedItemCount: 1,
      inventoryItemCount: 0,
      expenseCount: 1,
      totalBudgetAmount: 4.5,
    });
  });

  it('ne recrée pas de dépense ni de budget si une dépense existe déjà pour la ligne', async () => {
    tx.expense.findMany.mockResolvedValue([
      {
        id: 'expense-existing',
        invoiceItemId: 'item-1',
        amount: 4.5,
      },
    ]);

    const result = await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.inventoryItem.create).not.toHaveBeenCalled();
    expect(tx.expense.create).not.toHaveBeenCalled();
    expect(tx.invoiceItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: expect.objectContaining({
        productId: 'product-1',
        validated: true,
      }),
    });
    expect(result).toMatchObject({
      validatedItemCount: 0,
      skippedItemCount: 1,
      inventoryItemCount: 0,
      expenseCount: 0,
      totalBudgetAmount: 0,
    });
  });

  it('laisse la facture en COMPLETED lors d’une validation partielle', async () => {
    tx.invoiceItem.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);

    await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(tx.invoice.update).toHaveBeenLastCalledWith({
      where: { id: 'invoice-1' },
      data: expect.objectContaining({
        status: InvoiceStatus.COMPLETED,
      }),
    });
  });

  it('refuse une facture en cours ou en échec', async () => {
    prisma.invoice.findFirst.mockResolvedValueOnce({
      ...completedInvoice,
      status: InvoiceStatus.PROCESSING,
    });

    await expect(
      service.validateInvoiceForUser('user-1', 'invoice-1', {
        invoiceItemIds: ['item-1'],
      }),
    ).rejects.toThrow("La facture est encore en cours d'analyse");

    prisma.invoice.findFirst.mockResolvedValueOnce({
      ...completedInvoice,
      status: InvoiceStatus.FAILED,
    });

    await expect(
      service.validateInvoiceForUser('user-1', 'invoice-1', {
        invoiceItemIds: ['item-1'],
      }),
    ).rejects.toThrow(
      "Une facture en échec d'analyse ne peut pas être validée",
    );
  });

  it('supprime le PDF Cloudinary après validation complète', async () => {
    await service.validateInvoiceForUser('user-1', 'invoice-1', {
      invoiceItemIds: ['item-1'],
    });

    expect(cloudinary.deleteResourceFromUrl).toHaveBeenCalledWith(
      completedInvoice.pdfUrl,
      'raw',
    );
    expect(prisma.invoice.updateMany).toHaveBeenCalledWith({
      where: { id: 'invoice-1', pdfUrl: completedInvoice.pdfUrl },
      data: { pdfUrl: null, updatedAt: expect.any(Date) },
    });
  });

  it('écarte une facture analysée sans toucher au stock ni au budget', async () => {
    await service.dismissInvoiceForUser('user-1', 'invoice-1');

    expect(prisma.invoice.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'invoice-1', userId: 'user-1' } }),
    );
    expect(invoiceProcessingStateService.transition).toHaveBeenCalledWith(
      'invoice-1',
      'VALIDATED',
    );
    expect(prisma.invoice.update).toHaveBeenCalledWith({
      where: { id: 'invoice-1' },
      data: { status: InvoiceStatus.VALIDATED, updatedAt: expect.any(Date) },
    });
    expect(cloudinary.deleteResourceFromUrl).toHaveBeenCalledWith(
      completedInvoice.pdfUrl,
      'raw',
    );
    expect(tx.inventoryItem.create).not.toHaveBeenCalled();
    expect(tx.expense.create).not.toHaveBeenCalled();
  });

  it('n’écarte ni une facture inconnue, ni une facture en cours ou en échec', async () => {
    prisma.invoice.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.dismissInvoiceForUser('user-2', 'invoice-1'),
    ).rejects.toThrow('Facture non trouvée');

    for (const status of [InvoiceStatus.PROCESSING, InvoiceStatus.FAILED]) {
      prisma.invoice.findFirst.mockResolvedValueOnce({
        ...completedInvoice,
        status,
      });
      await expect(
        service.dismissInvoiceForUser('user-1', 'invoice-1'),
      ).rejects.toThrow('Seule une facture analysée peut être supprimée');
    }
    expect(prisma.invoice.update).not.toHaveBeenCalled();
  });

  it('accepte d’écarter deux fois la même facture', async () => {
    prisma.invoice.findFirst.mockResolvedValueOnce({
      ...completedInvoice,
      status: InvoiceStatus.VALIDATED,
    });
    await service.dismissInvoiceForUser('user-1', 'invoice-1');
    expect(prisma.invoice.update).not.toHaveBeenCalled();
  });

  it('purge les documents validés, échoués depuis 24 h ou non validés depuis 7 jours', async () => {
    const now = new Date('2026-11-15T12:00:00.000Z');
    prisma.invoice.findMany.mockResolvedValue([
      { id: 'validated', pdfUrl: 'https://cloudinary.com/validated.pdf' },
      { id: 'expired', pdfUrl: 'https://cloudinary.com/expired.pdf' },
    ]);

    const result = await service.purgeExpiredInvoiceDocuments(now);

    expect(prisma.invoice.findMany).toHaveBeenCalledWith({
      where: {
        pdfUrl: { not: null },
        OR: [
          { status: InvoiceStatus.VALIDATED },
          {
            status: InvoiceStatus.FAILED,
            updatedAt: { lte: new Date('2026-11-14T12:00:00.000Z') },
          },
          {
            status: {
              in: [InvoiceStatus.PROCESSING, InvoiceStatus.COMPLETED],
            },
            createdAt: { lte: new Date('2026-11-08T12:00:00.000Z') },
          },
        ],
      },
      select: { id: true, pdfUrl: true },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
    expect(cloudinary.deleteResourceFromUrl).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ deletedCount: 2, failedCount: 0 });
  });
});
