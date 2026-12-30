import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OpenFoodFactsInvoiceEnrichmentService } from './openfoodfacts-invoice-enrichment.service';

describe('OpenFoodFactsInvoiceEnrichmentService', () => {
  const configService = {
    get: jest.fn(),
  };
  const redisConnection = {
    get: jest.fn(),
    set: jest.fn(),
    pttl: jest.fn(),
  };
  const redis = {
    producerConnection: jest.fn(() => redisConnection),
  };
  const localRepository = {
    findByBarcode: jest.fn(),
    isConfigured: jest.fn(),
  };

  let service: OpenFoodFactsInvoiceEnrichmentService;
  let loggerSpy: jest.SpyInstance;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    loggerSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    configService.get.mockImplementation((key: string) => {
      if (key === 'OPENFOODFACTS_BASE_URL') {
        return 'https://world.openfoodfacts.test';
      }

      if (key === 'OPENFOODFACTS_TIMEOUT_MS') {
        return '2500';
      }

      return undefined;
    });
    fetchMock = jest.fn();
    global.fetch = fetchMock;
    redisConnection.get.mockResolvedValue(null);
    redisConnection.set.mockResolvedValue('OK');
    redisConnection.pttl.mockResolvedValue(50);
    localRepository.findByBarcode.mockResolvedValue(null);
    localRepository.isConfigured.mockReturnValue(false);
    service = new OpenFoodFactsInvoiceEnrichmentService(
      configService as unknown as ConfigService,
      redis as any,
      localRepository as any,
    );
  });

  afterEach(() => {
    loggerSpy.mockRestore();
    jest.restoreAllMocks();
  });

  it('enrichit une ligne avec un produit OpenFoodFacts trouvé', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: {
          code: '3017624010701',
          product_name_fr: 'Nutella',
          brands: 'Ferrero',
          quantity: '400 g',
          image_front_url: 'https://images.example/nutella.jpg',
          categories_tags_fr: ['fr:pates-a-tartiner'],
          nutriscore_grade: 'e',
          ecoscore_grade: 'd',
          nova_group: 4,
          ingredients_text_fr: 'Sucre, huile de palme, noisettes',
          nutriments: {
            'energy-kcal_100g': 539,
            carbohydrates_100g: 57.5,
            sugars_100g: 56.3,
            proteins_100g: 6.3,
            fat_100g: 30.9,
            'saturated-fat_100g': 10.6,
            fiber_100g: 0,
            salt_100g: 0.1,
          },
          completeness: 0.92,
        },
      }),
    });

    const [result] = await service.enrichItems([
      {
        detectedName: 'Nutella',
        quantity: 1,
        confidence: 0.9,
        productCode: '3017624010701',
        suggestedEans: [],
      },
    ]);

    const [lookupUrl] = fetchMock.mock.calls[0];
    expect(lookupUrl).toContain(
      'https://world.openfoodfacts.test/api/v3.6/product/3017624010701.json',
    );
    expect(lookupUrl).toContain('nutriscore_grade');
    expect(lookupUrl).toContain('ecoscore_grade');
    expect(lookupUrl).toContain('nova_group');
    expect(lookupUrl).toContain('ingredients_text_fr');
    expect(lookupUrl).toContain('nutriments');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Accept: 'application/json',
        }),
      }),
    );
    expect(result).toMatchObject({
      selectedEan: '3017624010701',
      suggestedEans: ['3017624010701'],
      externalProductProvider: 'openfoodfacts',
      externalProductStatus: 'FOUND',
      externalProductData: {
        source: 'openfoodfacts',
        barcode: '3017624010701',
        name: 'Nutella',
        brand: 'Ferrero',
        quantity: '400 g',
        imageUrl: 'https://images.example/nutella.jpg',
        categoriesTags: ['fr:pates-a-tartiner'],
        nutriscore: 'E',
        ecoscore: 'D',
        novascore: 'GROUP_4',
        ingredients: 'Sucre, huile de palme, noisettes',
        nutrients: {
          energy: 539,
          carbohydrates: 57.5,
          sugars: 56.3,
          proteins: 6.3,
          fats: 30.9,
          saturatedFats: 10.6,
          fiber: 0,
          salt: 0.1,
        },
        completeness: 0.92,
      },
      externalProductError: null,
    });
  });

  it('marque une ligne comme introuvable sans échouer', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 0,
        status_verbose: 'product not found',
      }),
    });

    const result = await service.lookupBarcode('9999999999999');

    expect(result).toEqual({
      status: 'NOT_FOUND',
      data: null,
      error: null,
    });
    expect(redisConnection.set).toHaveBeenCalledWith(
      'invoice:openfoodfacts:v1:9999999999999',
      expect.any(String),
      'EX',
      21600,
    );
  });

  it('réutilise une réponse du cache sans appeler le fournisseur', async () => {
    redisConnection.get.mockResolvedValue(
      JSON.stringify({
        status: 'FOUND',
        data: {
          source: 'openfoodfacts',
          barcode: '3017624010701',
          name: 'Produit en cache',
        },
        error: null,
      }),
    );

    const result = await service.lookupBarcode('3017624010701');

    expect(result.status).toBe('FOUND');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('utilise la copie locale avant le fournisseur distant', async () => {
    localRepository.findByBarcode.mockResolvedValue({
      code: '3017624010701',
      product_name: 'Produit local',
      brands: 'Marque locale',
      categories_tags: ['fr:epicerie'],
      last_modified_t: 1_700_000_000,
    });

    const result = await service.lookupBarcode('3017624010701');

    expect(result).toMatchObject({
      status: 'FOUND',
      data: {
        barcode: '3017624010701',
        name: 'Produit local',
        brand: 'Marque locale',
        categoriesTags: ['fr:epicerie'],
        raw: { last_modified_t: 1_700_000_000 },
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(redisConnection.set).toHaveBeenCalled();
  });

  it('garde le fallback distant quand Redis est injoignable', async () => {
    localRepository.isConfigured.mockReturnValue(true);
    redisConnection.get.mockRejectedValue(new Error('redis down'));
    redisConnection.set.mockRejectedValue(new Error('redis down'));
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: { code: '3017624010701', product_name_fr: 'Produit distant' },
      }),
    });

    const result = await service.lookupBarcode('3017624010701');

    expect(result.status).toBe('FOUND');
  });

  it('réserve un créneau Redis avant un fallback distant', async () => {
    localRepository.isConfigured.mockReturnValue(true);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: { code: '3017624010701', product_name_fr: 'Produit distant' },
      }),
    });

    const result = await service.lookupBarcode('3017624010701');

    expect(result.status).toBe('FOUND');
    expect(redisConnection.set).toHaveBeenCalledWith(
      'openfoodfacts:remote-read-slot:v1',
      expect.any(String),
      'PX',
      4200,
      'NX',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('déduplique deux EAN identiques pendant une même facture', async () => {
    let resolveFetch: (value: unknown) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );

    const enrichment = service.enrichItems([
      {
        detectedName: 'Produit A',
        quantity: 1,
        confidence: 0.9,
        selectedEan: '3017624010701',
      },
      {
        detectedName: 'Produit B',
        quantity: 1,
        confidence: 0.9,
        selectedEan: '3017624010701',
      },
    ]);

    await Promise.resolve();
    resolveFetch({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: { code: '3017624010701', product_name_fr: 'Produit' },
      }),
    });
    await enrichment;

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('continue sans cache lorsque Redis est indisponible', async () => {
    redisConnection.get.mockRejectedValue(new Error('REDIS_DOWN'));
    redisConnection.set.mockRejectedValue(new Error('REDIS_DOWN'));
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: { code: '3017624010701', product_name_fr: 'Produit' },
      }),
    });

    const result = await service.lookupBarcode('3017624010701');

    expect(result.status).toBe('FOUND');
  });

  it('ignore une ligne sans code-barres valide sans appeler OpenFoodFacts', async () => {
    const [result] = await service.enrichItems([
      {
        detectedName: 'Produit sans EAN',
        quantity: 1,
        confidence: 0.8,
        selectedEan: 'EAN inconnu',
        productCode: '123',
      },
    ]);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      externalProductProvider: 'openfoodfacts',
      externalProductStatus: 'SKIPPED',
      externalProductData: null,
      externalProductError: null,
    });
  });

  it('ignore une référence interne même si elle ressemble à un code-barres', async () => {
    const [result] = await service.enrichItems([
      {
        detectedName: 'Raisins blancs',
        quantity: 1,
        confidence: 0.95,
        productForm: 'BULK',
        barcodeType: 'STORE_REFERENCE',
        selectedEan: '2012345678901',
        productCode: '2012345678901',
      },
    ]);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      productForm: 'BULK',
      barcodeType: 'STORE_REFERENCE',
      externalProductStatus: 'SKIPPED',
      externalProductData: null,
    });
  });

  it('utilise productCode lorsque selectedEan est présent mais invalide', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: {
          code: '3564700012345',
          product_name_fr: 'Produit de secours',
        },
      }),
    });

    const [result] = await service.enrichItems([
      {
        detectedName: 'Produit',
        quantity: 1,
        confidence: 0.8,
        selectedEan: 'invalide',
        productCode: '3564700012345',
      },
    ]);

    expect(fetchMock.mock.calls[0][0]).toContain('/3564700012345');
    expect(result).toMatchObject({
      selectedEan: '3564700012345',
      externalProductStatus: 'FOUND',
    });
  });

  it('retourne un statut erreur quand OpenFoodFacts échoue', async () => {
    fetchMock.mockRejectedValue(new Error('NETWORK_ERROR'));

    const [result] = await service.enrichItems([
      {
        detectedName: 'Produit réseau',
        quantity: 1,
        confidence: 0.8,
        selectedEan: '3564700012345',
      },
    ]);

    expect(result).toMatchObject({
      selectedEan: '3564700012345',
      externalProductProvider: 'openfoodfacts',
      externalProductStatus: 'ERROR',
      externalProductData: null,
      externalProductError: 'NETWORK_ERROR',
    });
  });

  it('réessaie un 429 en respectant Retry-After', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: { get: jest.fn().mockReturnValue('0') },
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({
          status: 1,
          product: {
            code: '3564700012345',
            product_name_fr: 'Produit repris',
          },
        }),
      });

    const result = await service.lookupBarcode('3564700012345');

    expect(result.status).toBe('FOUND');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('marque les produits trouvés mais sans nom comme incomplets', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: {
          code: '3564700012345',
          brands: 'Marque test',
        },
      }),
    });

    const result = await service.lookupBarcode('3564700012345');

    expect(result.status).toBe('INCOMPLETE');
    expect(result.data).toMatchObject({
      barcode: '3564700012345',
      brand: 'Marque test',
      name: null,
      nutriscore: null,
      ecoscore: null,
      novascore: null,
      ingredients: null,
      nutrients: null,
    });
  });

  it('conserve les données brutes utiles au fallback', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: {
          code: '3564700012345',
          product_name_fr: 'Produit illustré',
          selected_images: {
            front: {
              display: { fr: 'https://images.example/front-fr.jpg' },
            },
          },
        },
      }),
    });

    const result = await service.lookupBarcode('3564700012345');

    expect(result.data).toMatchObject({
      imageUrl: 'https://images.example/front-fr.jpg',
      raw: {
        selected_images: {
          front: {
            display: { fr: 'https://images.example/front-fr.jpg' },
          },
        },
      },
    });
  });

  it('déduit une catégorie et un stockage internes depuis les données OFF', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        status: 1,
        product: {
          code: '3564700012345',
          product_name_fr: 'Yaourt nature',
          categories_tags_fr: ['fr:produits-laitiers'],
        },
      }),
    });

    const [result] = await service.enrichItems([
      {
        detectedName: 'Yaourt',
        quantity: 4,
        confidence: 0.8,
        selectedEan: '3564700012345',
      },
    ]);

    expect(result).toMatchObject({
      category: 'produits-laitiers',
      storageLocation: 'Réfrigérateur',
    });
  });
});
