import { z } from 'zod';

import { API_URL } from '@/lib/api-url';
import { authClient } from '@/lib/auth-client';

export const INVOICE_MAX_SIZE_BYTES = 5 * 1024 * 1024;
// L'analyse peut se faire pendant la requête : elle dure alors plusieurs dizaines de secondes.
const IMPORT_TIMEOUT_MS = 180_000;
const DEFAULT_ERROR = 'La facture n’a pas pu être envoyée. Réessayez.';
const NETWORK_ERROR =
  'InEat ne répond pas. Vérifiez votre connexion internet, puis réessayez.';
const SESSION_ERROR = 'Votre session InEat a expiré. Reconnectez-vous.';

const ImportedInvoiceSchema = z.object({
  id: z.string(),
  status: z.string(),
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

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
};

/** Envoie une facture PDF à l'import existant, sans l'écrire sur le téléphone. */
export const importInvoicePdf = async (
  pdf: Uint8Array<ArrayBuffer>,
): Promise<ImportedInvoice> => {
  const form = new FormData();
  const file: InMemoryFile = {
    name: 'facture.pdf',
    type: 'application/pdf',
    bytes: async (): Promise<Uint8Array<ArrayBuffer>> => pdf,
  };
  form.append('file', file as unknown as Blob);

  const controller = new AbortController();
  const timer = setTimeout((): void => controller.abort(), IMPORT_TIMEOUT_MS);
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(`${API_URL}/invoices/drive-import`, {
      method: 'POST',
      headers: { cookie: authClient.getCookie() },
      credentials: 'omit',
      body: form,
      signal: controller.signal,
    });
    body = await readJson(response);
  } catch {
    throw new InvoiceImportError(NETWORK_ERROR);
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

  const imported = ImportResponseSchema.safeParse(body);
  if (!imported.success) throw new InvoiceImportError(DEFAULT_ERROR);
  return imported.data.data;
};
