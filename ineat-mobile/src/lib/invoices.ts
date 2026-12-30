import { z } from 'zod';

import { API_URL } from '@/lib/api-url';
import { authClient } from '@/lib/auth-client';

export const INVOICE_MAX_SIZE_BYTES = 5 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 120_000;
const REQUEST_TIMEOUT_MS = 15_000;
const POLL_INTERVAL_MS = 3_000;
const MAX_POLL_FAILURES = 5;
const ANALYSIS_TIMEOUT_MS = 15 * 60_000;
const DEFAULT_ERROR = 'La facture n’a pas pu être envoyée. Réessayez.';
const NETWORK_ERROR =
  'InEat ne répond pas. Vérifiez votre connexion internet, puis réessayez.';
const ANALYSIS_ERROR = 'L’analyse de la facture n’a pas abouti. Réessayez.';
const ANALYSIS_TIMEOUT_ERROR =
  'L’analyse prend plus de temps que prévu. Revenez dans quelques minutes.';
const SESSION_ERROR = 'Votre session InEat a expiré. Reconnectez-vous.';

const ImportedInvoiceSchema = z.object({
  id: z.string(),
  processingStage: z.string(),
  items: z.array(z.object({ id: z.string() })),
});
const ImportResponseSchema = z.object({ data: ImportedInvoiceSchema });
const ErrorResponseSchema = z.object({ message: z.string() });

export type ImportedInvoice = z.infer<typeof ImportedInvoiceSchema>;

/** Le fetch d'Expo lit une pièce jointe en mémoire par sa méthode `bytes`. */
interface InMemoryFile extends Pick<Blob, 'type' | 'bytes'> {
  name: string;
}

/** Erreur dont le message peut être montré tel quel. */
export class InvoiceImportError extends Error {}
class InvoiceNetworkError extends InvoiceImportError {}

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
};

const requestApi = async (
  path: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<unknown> => {
  const controller = new AbortController();
  const timer = setTimeout((): void => controller.abort(), timeoutMs);
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { cookie: authClient.getCookie() },
      credentials: 'omit',
      signal: controller.signal,
    });
    body = await readJson(response);
  } catch {
    throw new InvoiceNetworkError(NETWORK_ERROR);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401) throw new InvoiceImportError(SESSION_ERROR);
  if (!response.ok) {
    const error = ErrorResponseSchema.safeParse(body);
    throw new InvoiceImportError(
      error.success ? error.data.message : DEFAULT_ERROR,
    );
  }
  return body;
};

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
  if (!imported.success) throw new InvoiceImportError(DEFAULT_ERROR);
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
      throw new InvoiceImportError(ANALYSIS_ERROR);
    }
    if (['READY_FOR_REVIEW', 'VALIDATED'].includes(current.processingStage)) {
      return current;
    }
    if (Date.now() > deadline) {
      throw new InvoiceImportError(ANALYSIS_TIMEOUT_ERROR);
    }
    onProgress(current.processingStage);
    await new Promise<void>((resolve: () => void): void => {
      setTimeout(resolve, POLL_INTERVAL_MS);
    });

    try {
      const latest = ImportedInvoiceSchema.safeParse(
        await requestApi(`/invoices/${invoice.id}`, {}, REQUEST_TIMEOUT_MS),
      );
      if (!latest.success) throw new InvoiceImportError(DEFAULT_ERROR);
      current = latest.data;
      failures = 0;
    } catch (error) {
      // Une coupure passagère n'interrompt pas l'analyse.
      failures += 1;
      const isTemporary: boolean = error instanceof InvoiceNetworkError;
      if (!isTemporary || failures >= MAX_POLL_FAILURES) throw error;
    }
  }
  return current;
};
