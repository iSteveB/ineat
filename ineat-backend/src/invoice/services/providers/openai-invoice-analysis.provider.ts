import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AnalyzedInvoice,
  ContractualInvoiceAnalysisProvider,
} from './invoice-analysis-provider';
import { InvoiceDocumentExtraction } from './invoice-analysis-contracts';
import {
  KNOWN_INVOICE_CATEGORY_SLUGS,
  OpenAIExtractedInvoicePayload,
  normalizeOpenAIInvoiceAnalysis,
} from './openai-invoice-normalizer';
import { PRESERVATION_CATEGORIES } from '../../../inventory/constants/expiry-rules';

interface OpenAIErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: string;
    param?: string;
  };
}

export class OpenAIInvoiceAnalysisError extends Error {
  constructor(
    message: string,
    readonly model: string,
    readonly status: number,
    readonly providerCode?: string,
    readonly providerType?: string,
    readonly providerParam?: string,
    readonly requestId?: string | null,
  ) {
    super(message);
    this.name = 'OpenAIInvoiceAnalysisError';
  }
}

interface OpenAIUsage {
  input_tokens?: number;
  output_tokens?: number;
  output_tokens_details?: { reasoning_tokens?: number };
}

const REASONING_EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh'] as const;
type ReasoningEffort = (typeof REASONING_EFFORTS)[number];
// Reading a table needs little reasoning; the API default (medium) is slower.
const DEFAULT_REASONING_EFFORT: ReasoningEffort = 'low';

const INVOICE_EXTRACTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'merchantName',
    'totalAmount',
    'currency',
    'purchaseDate',
    'invoiceNumber',
    'orderNumber',
    'confidence',
    'lines',
  ],
  properties: {
    merchantName: { type: ['string', 'null'] },
    totalAmount: { type: ['number', 'null'] },
    currency: {
      type: ['string', 'null'],
      description: 'Code devise ISO 4217, par exemple EUR.',
    },
    purchaseDate: {
      type: ['string', 'null'],
      description: 'Date ISO 8601 YYYY-MM-DD si visible, null sinon.',
    },
    invoiceNumber: { type: ['string', 'null'] },
    orderNumber: { type: ['string', 'null'] },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    lines: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'rawLabel',
          'detectedName',
          'lineType',
          'isFood',
          'productForm',
          'barcodeType',
          'quantity',
          'unit',
          'unitPrice',
          'totalPrice',
          'discount',
          'ean',
          'categoryHint',
          'preservationCategory',
          'storageLocation',
          'confidence',
        ],
        properties: {
          rawLabel: {
            type: ['string', 'null'],
            description: 'Libellé exact visible sur la ligne facture.',
          },
          detectedName: {
            type: ['string', 'null'],
            description: 'Nom produit nettoyé si la ligne est un produit.',
          },
          lineType: {
            type: 'string',
            enum: ['product', 'fee', 'discount', 'total', 'payment', 'unknown'],
          },
          isFood: {
            type: 'boolean',
            description:
              'true uniquement pour un aliment ou une boisson destiné à la consommation humaine; false pour toutes les autres lignes, notamment hygiène, entretien, maison et beauté.',
          },
          productForm: {
            type: 'string',
            enum: ['FRESH', 'BULK', 'PACKAGED', 'UNKNOWN'],
            description:
              'Mode de présentation du produit, déterminé sémantiquement même si le libellé ne contient pas le mot vrac.',
          },
          barcodeType: {
            type: 'string',
            enum: ['GTIN', 'STORE_REFERENCE', 'NONE', 'UNKNOWN'],
            description:
              'Nature du code visible : véritable GTIN fabricant, référence interne enseigne, aucun code, ou incertain.',
          },
          quantity: { type: ['number', 'null'] },
          unit: { type: ['string', 'null'] },
          unitPrice: { type: ['number', 'null'] },
          totalPrice: { type: ['number', 'null'] },
          discount: { type: ['number', 'null'] },
          ean: {
            type: ['string', 'null'],
            description: 'Code EAN visible, 8 à 13 chiffres, null sinon.',
          },
          categoryHint: {
            type: ['string', 'null'],
            description: `Indice de catégorie. Préférer un de ces slugs si évident: ${KNOWN_INVOICE_CATEGORY_SLUGS.join(', ')}.`,
          },
          preservationCategory: {
            type: ['string', 'null'],
            enum: [...PRESERVATION_CATEGORIES, null],
            description:
              'Catégorie de conservation exacte. null si le produit est ambigu, sec, en conserve fermée ou industriel avec date fabricant.',
          },
          storageLocation: {
            type: ['string', 'null'],
            enum: ['refrigerateur', 'congelateur', 'placard', null],
            description:
              'Lieu de stockage domestique le plus probable. null en cas de doute.',
          },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
        },
      },
    },
  },
};

const INVOICE_ANALYSIS_PROMPT = [
  'Analyse cette facture Drive PDF française.',
  'Extrais les métadonnées et toutes les lignes visibles.',
  'Classe chaque ligne avec lineType: product, fee, discount, total, payment ou unknown.',
  'Pour chaque ligne, indique isFood=true uniquement si elle correspond à un aliment ou une boisson destiné à la consommation humaine; utilise false dans tous les autres cas.',
  'Les produits d’hygiène, beauté, entretien, maison et tous les autres produits non alimentaires doivent avoir isFood=false.',
  'Pour productForm, classe sémantiquement chaque aliment comme FRESH, BULK, PACKAGED ou UNKNOWN sans dépendre de la présence du mot « vrac » dans le libellé.',
  'FRESH désigne notamment fruits, légumes, viande, poisson et produits à la coupe; BULK les produits vendus en vrac ou au poids; PACKAGED les produits emballés avec un GTIN fabricant.',
  'Pour les lignes qui ne sont pas des produits alimentaires, utilise productForm=UNKNOWN.',
  'Pour barcodeType, distingue un véritable GTIN fabricant d’une référence interne de l’enseigne. Les codes de poids/prix variable et les références propres au magasin sont STORE_REFERENCE.',
  'Utilise barcodeType=NONE lorsqu’aucun code n’est visible et UNKNOWN lorsqu’un code visible ne peut pas être identifié avec certitude.',
  'Ne transforme pas les frais, totaux, moyens de paiement ou remises globales en produits.',
  'Les prix sont en euros TTC sauf mention contraire.',
  'Pour chaque produit, quantity est un entier positif correspondant au nombre d’unités achetées affiché sur la facture.',
  'Lis en priorité la colonne Qté, Qte. ou Quantité de la ligne produit; si elle est visible, quantity ne doit jamais être null.',
  'Exemples: 4 oranges => quantity 4; 5 paquets de farine 3 kg => quantity 5, pas 15 ni 3.',
  'Pour chaque produit, unitPrice est le prix unitaire TTC. Si seule une ligne totale est visible, calcule unitPrice = totalPrice / quantity.',
  'Pour categoryHint, utilise un slug connu seulement si la catégorie est évidente.',
  `Pour preservationCategory, choisis uniquement parmi: ${PRESERVATION_CATEGORIES.join(', ')}.`,
  'Utilise null pour preservationCategory ou storageLocation dès que la classification est incertaine.',
  'Ne donne pas de catégorie de conservation aux produits secs, conserves fermées et produits industriels dont la date fabricant doit primer.',
  'Si une information est absente ou incertaine, utilise null et baisse la confidence.',
].join(' ');

export const OPENAI_INVOICE_VERSIONS = {
  pipeline: 'invoice-analysis-v1',
  prompt: 'drive-invoice-fr-v6',
  schema: 'drive-invoice-v6',
  normalizer: 'openai-invoice-normalizer-v4',
} as const;

@Injectable()
export class OpenAIInvoiceAnalysisProvider implements ContractualInvoiceAnalysisProvider<OpenAIExtractedInvoicePayload> {
  readonly providerName = 'openai';
  private readonly logger = new Logger(OpenAIInvoiceAnalysisProvider.name);

  constructor(private readonly configService: ConfigService) {}

  async analyzePdf(
    pdfUrl: string,
    pdfBuffer?: Buffer,
  ): Promise<AnalyzedInvoice> {
    const extraction = await this.extractDocument(pdfUrl, pdfBuffer);
    return this.interpretDocument(extraction, pdfUrl);
  }

  async extractDocument(
    pdfUrl: string,
    pdfBuffer?: Buffer,
  ): Promise<InvoiceDocumentExtraction<OpenAIExtractedInvoicePayload>> {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY_INVOICE');

    if (!apiKey) {
      throw new Error(
        'OPENAI_API_KEY_INVOICE is required for invoice analysis',
      );
    }

    const model =
      this.configService.get<string>('OPENAI_INVOICE_MODEL') ?? 'gpt-5.5';
    const effort = this.getReasoningEffort();
    const fileInput = createPdfFileInput(pdfUrl, pdfBuffer);
    const startedAt = Date.now();

    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        reasoning: { effort },
        input: [
          {
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: INVOICE_ANALYSIS_PROMPT,
              },
              fileInput,
            ],
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'drive_invoice_extraction',
            strict: true,
            schema: INVOICE_EXTRACTION_SCHEMA,
          },
        },
      }),
    });

    const responseBody = await response.json().catch(() => null);

    if (!response.ok) {
      throw buildOpenAIInvoiceAnalysisError(response, responseBody, model);
    }

    const usage = (responseBody as { usage?: OpenAIUsage } | null)?.usage;
    this.logger.log(
      JSON.stringify({
        event: 'invoice_openai_extraction_completed',
        model,
        effort,
        durationMs: Date.now() - startedAt,
        inputTokens: usage?.input_tokens,
        outputTokens: usage?.output_tokens,
        reasoningTokens: usage?.output_tokens_details?.reasoning_tokens,
      }),
    );

    const outputText = extractResponseOutputText(responseBody);
    const parsedPayload = parseOpenAIPayload(outputText);

    return {
      provider: this.providerName,
      confidence: parsedPayload.confidence,
      pages: [],
      payload: parsedPayload,
      versions: { ...OPENAI_INVOICE_VERSIONS, model },
    };
  }

  private getReasoningEffort(): ReasoningEffort {
    const configured = this.configService
      .get<string>('OPENAI_INVOICE_REASONING_EFFORT')
      ?.trim()
      .toLowerCase();
    return (
      REASONING_EFFORTS.find((effort) => effort === configured) ??
      DEFAULT_REASONING_EFFORT
    );
  }

  interpretDocument(
    extraction: InvoiceDocumentExtraction<OpenAIExtractedInvoicePayload>,
    pdfUrl: string,
  ): AnalyzedInvoice {
    return normalizeOpenAIInvoiceAnalysis({
      payload: extraction.payload,
      pdfUrl,
      model: extraction.versions.model,
      versions: extraction.versions,
    });
  }
}

function buildOpenAIInvoiceAnalysisError(
  response: Response,
  responseBody: unknown,
  model: string,
): OpenAIInvoiceAnalysisError {
  const errorPayload = responseBody as OpenAIErrorPayload | null;
  const providerCode = errorPayload?.error?.code;
  const providerType = errorPayload?.error?.type;
  const providerParam = errorPayload?.error?.param;
  const requestId = response.headers?.get('x-request-id') ?? null;
  const details = [
    `status=${response.status}`,
    `model=${model}`,
    providerCode ? `code=${providerCode}` : null,
    providerType ? `type=${providerType}` : null,
    providerParam ? `param=${providerParam}` : null,
    requestId ? `requestId=${requestId}` : null,
  ].filter(Boolean);

  return new OpenAIInvoiceAnalysisError(
    `OpenAI invoice analysis failed (${details.join(', ')})`,
    model,
    response.status,
    providerCode,
    providerType,
    providerParam,
    requestId,
  );
}

function createPdfFileInput(pdfUrl: string, pdfBuffer?: Buffer) {
  if (pdfBuffer?.length) {
    return {
      type: 'input_file',
      filename: 'facture-drive.pdf',
      file_data: `data:application/pdf;base64,${pdfBuffer.toString('base64')}`,
    };
  }

  return {
    type: 'input_file',
    file_url: pdfUrl,
  };
}

function extractResponseOutputText(responseBody: any): string {
  if (typeof responseBody?.output_text === 'string') {
    return responseBody.output_text;
  }

  const content = responseBody?.output
    ?.flatMap((outputItem: any) => outputItem?.content ?? [])
    ?.find((contentItem: any) => typeof contentItem?.text === 'string');

  if (content?.text) {
    return content.text;
  }

  throw new Error('OpenAI invoice analysis returned no text output');
}

function parseOpenAIPayload(outputText: string): OpenAIExtractedInvoicePayload {
  const parsed = JSON.parse(outputText) as OpenAIExtractedInvoicePayload;

  if (!parsed || !Array.isArray(parsed.lines)) {
    throw new Error('OpenAI invoice analysis returned invalid JSON');
  }

  return parsed;
}

export { normalizeOpenAIInvoiceAnalysis } from './openai-invoice-normalizer';
