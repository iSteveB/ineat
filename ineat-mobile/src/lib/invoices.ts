import { z } from 'zod';

import { ApiError, ApiNetworkError, requestApi } from '@/lib/api';

export const INVOICE_MAX_SIZE_BYTES = 5 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 120_000;
const POLL_INTERVAL_MS = 3_000;
const MAX_POLL_FAILURES = 5;
const ANALYSIS_TIMEOUT_MS = 15 * 60_000;
const DEFAULT_ERROR = 'La réponse d’InEat est illisible. Réessayez.';
const ANALYSIS_ERROR = 'L’analyse de la facture n’a pas abouti. Réessayez.';
const ANALYSIS_TIMEOUT_ERROR =
  'L’analyse prend plus de temps que prévu. Revenez dans quelques minutes.';

const ImportedInvoiceSchema = z.object({
  id: z.string(),
  processingStage: z.string(),
  items: z.array(z.object({ id: z.string() })),
});
const ImportResponseSchema = z.object({ data: ImportedInvoiceSchema });

export type ImportedInvoice = z.infer<typeof ImportedInvoiceSchema>;

/** Le fetch d'Expo lit une pièce jointe en mémoire par sa méthode `bytes`. */
interface InMemoryFile extends Pick<Blob, 'type' | 'bytes'> {
  name: string;
}

/**
 * Envoie une facture PDF à l'import existant, sans l'écrire sur le téléphone.
 * Renvoyer la même référence redonne la facture déjà importée.
 */
export const importInvoicePdf = async (
  pdf: Uint8Array<ArrayBuffer>,
  externalReference: string,
): Promise<ImportedInvoice> => {
  const form = new FormData();
  const file: InMemoryFile = {
    name: 'facture.pdf',
    type: 'application/pdf',
    bytes: async (): Promise<Uint8Array<ArrayBuffer>> => pdf,
  };
  form.append('externalReference', externalReference);
  form.append('file', file as unknown as Blob);

  const body: unknown = await requestApi(
    '/invoices/drive-import',
    { method: 'POST', body: form },
    UPLOAD_TIMEOUT_MS,
  );
  const imported = ImportResponseSchema.safeParse(body);
  if (!imported.success) throw new ApiError(DEFAULT_ERROR);
  return imported.data.data;
};

/** Suit l'analyse, faite en arrière-plan par le backend, jusqu'à sa fin. */
export const waitForInvoice = async (
  invoice: ImportedInvoice,
  shouldContinue: () => boolean,
  onProgress: (stage: string) => void,
): Promise<ImportedInvoice> => {
  const deadline: number = Date.now() + ANALYSIS_TIMEOUT_MS;
  let current: ImportedInvoice = invoice;
  let failures = 0;

  while (shouldContinue()) {
    if (current.processingStage === 'FAILED') {
      throw new ApiError(ANALYSIS_ERROR);
    }
    if (['READY_FOR_REVIEW', 'VALIDATED'].includes(current.processingStage)) {
      return current;
    }
    if (Date.now() > deadline) {
      throw new ApiError(ANALYSIS_TIMEOUT_ERROR);
    }
    onProgress(current.processingStage);
    await new Promise<void>((resolve: () => void): void => {
      setTimeout(resolve, POLL_INTERVAL_MS);
    });

    try {
      const latest = ImportedInvoiceSchema.safeParse(
        await requestApi(`/invoices/${invoice.id}`),
      );
      if (!latest.success) throw new ApiError(DEFAULT_ERROR);
      current = latest.data;
      failures = 0;
    } catch (error) {
      // Une coupure passagère n'interrompt pas l'analyse.
      failures += 1;
      const isTemporary: boolean = error instanceof ApiNetworkError;
      if (!isTemporary || failures >= MAX_POLL_FAILURES) throw error;
    }
  }
  return current;
};
