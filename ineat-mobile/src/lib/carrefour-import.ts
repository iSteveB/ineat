import { ApiNetworkError } from '@/lib/api';
import {
  decodeBase64,
  loadKnownInvoices,
  saveKnownInvoices,
} from '@/lib/carrefour';
import { importInvoicePdf, waitForInvoice } from '@/lib/invoices';
import type { ImportedInvoice } from '@/lib/invoices';

/** Nombre de factures importées à la suite, au plus. */
export const MAX_IMPORTS = 5;

/** Carrefour n'a pas donné le PDF : un nouvel essai peut suffire. */
export class DownloadError extends ApiNetworkError {
  constructor() {
    super('Carrefour n’a pas fourni la facture. Réessayez dans un instant.');
  }
}

/** Les factures de la liste qui n'ont pas encore été importées. */
export const findNewInvoices = async (
  userId: string,
  keys: string[],
): Promise<string[]> => {
  const known: string[] | null = await loadKnownInvoices(userId);
  if (known !== null) {
    return keys.filter((key: string): boolean => !known.includes(key));
  }
  // Première liaison : seule la facture en tête de liste est importée, car les
  // courses plus anciennes sont souvent déjà consommées.
  await saveKnownInvoices(userId, keys.slice(1));
  return keys.slice(0, 1);
};

interface ImportOptions {
  userId: string;
  key: string;
  download: (key: string) => Promise<string | null>;
  shouldContinue: () => boolean;
  onSent?: () => Promise<void>;
  onStage?: (stage: string) => void;
}

/**
 * Importe une facture et attend son analyse. Renvoie `null` si l'attente a été
 * interrompue : le backend redonnera cette même facture au prochain essai.
 */
export const importCarrefourInvoice = async ({
  userId,
  key,
  download,
  shouldContinue,
  onSent,
  onStage,
}: ImportOptions): Promise<ImportedInvoice | null> => {
  const base64: string | null = await download(key);
  if (!shouldContinue()) return null;
  if (base64 === null) throw new DownloadError();

  const sent: ImportedInvoice = await importInvoicePdf(
    decodeBase64(base64),
    `carrefour:${key}`,
  );
  await onSent?.();
  const analyzed: ImportedInvoice = await waitForInvoice(
    sent,
    shouldContinue,
    (stage: string): void => onStage?.(stage),
  );
  if (!shouldContinue()) return null;

  const known: string[] = (await loadKnownInvoices(userId)) ?? [];
  await saveKnownInvoices(userId, [...known, key]);
  return analyzed;
};
