import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import { INVOICE_MAX_SIZE_BYTES } from '@/lib/invoices';

export const CARREFOUR_PURCHASES_URL =
  'https://www.carrefour.fr/mon-compte/mes-achats';
const SHOP_HOST = 'www.carrefour.fr';
const LOGIN_HOST = 'moncompte.carrefour.fr';
const PURCHASES_PATTERN = /^\/mon-compte\/mes-achats(\/en-ligne)?\/?$/;

export type CarrefourPage = 'login' | 'purchases' | 'other';

const CarrefourMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('invoice-list'), keys: z.array(z.string()) }),
  z.object({
    type: z.literal('invoice-pdf'),
    key: z.string(),
    base64: z.string().nullable(),
  }),
]);
export type CarrefourMessage = z.infer<typeof CarrefourMessageSchema>;

const StoredKeysSchema = z.array(z.string());

const parseJson = (value: string): unknown => {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
};

const splitUrl = (url: string): { host: string; path: string } => {
  // Les paramètres d'URL sont ignorés : ils peuvent contenir des jetons.
  const match: RegExpMatchArray | null = url.match(
    /^https:\/\/([^/?#]+)([^?#]*)/,
  );
  return { host: match?.[1] ?? '', path: match?.[2] ?? '' };
};

export const identifyPage = (url: string): CarrefourPage => {
  const { host, path } = splitUrl(url);
  if (host === LOGIN_HOST) return 'login';
  if (host === SHOP_HOST && PURCHASES_PATTERN.test(path)) return 'purchases';
  return 'other';
};

/** Lit un message de la page, en refusant ce qui ne vient pas de Carrefour. */
export const parseCarrefourMessage = (
  data: string,
  url: string,
): CarrefourMessage | null => {
  if (splitUrl(url).host !== SHOP_HOST) return null;
  const message = CarrefourMessageSchema.safeParse(parseJson(data));
  return message.success ? message.data : null;
};

export const decodeBase64 = (base64: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(base64), (character: string): number =>
    character.charCodeAt(0),
  );

/** Attend la liste des commandes, puis transmet l'identifiant des factures. */
export const LIST_INVOICES_SCRIPT: string = String.raw`(async function () {
  if (window.location.hostname !== '${SHOP_HOST}' || window.ineatInvoices) return;
  var invoices = window.ineatInvoices = new Map();
  var wait = function (ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  };
  var readInvoices = function () {
    document.querySelectorAll('a[href*="/mes-achats/facture/"]').forEach(function (link) {
      var url = new URL(link.getAttribute('href'), window.location.href);
      if (url.origin === window.location.origin) {
        invoices.set(url.pathname.split('/').pop() + ':' + (url.searchParams.get('invoiceType') || ''), url.href);
      }
    });
  };

  readInvoices();
  for (var attempt = 0; attempt < 30 && invoices.size === 0; attempt += 1) {
    await wait(500);
    readInvoices();
  }
  if (invoices.size > 0) {
    await wait(500);
    readInvoices();
  }
  window.ReactNativeWebView.postMessage(JSON.stringify({
    type: 'invoice-list', keys: Array.from(invoices.keys())
  }));
})(); true;`;

/** Télécharge une facture de la liste avec la session ouverte dans la page. */
export const buildDownloadScript = (
  key: string,
): string => String.raw`(async function () {
  if (window.location.hostname !== '${SHOP_HOST}') return;
  var key = ${JSON.stringify(key)};
  var base64 = null;
  try {
    var response = await fetch(window.ineatInvoices.get(key), { credentials: 'same-origin' });
    var blob = await response.blob();
    var signature = await blob.slice(0, 5).text();
    if (response.ok && signature === '%PDF-' && blob.size <= ${INVOICE_MAX_SIZE_BYTES}) {
      base64 = await new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () { resolve(reader.result.split(',')[1]); };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
  } catch (error) {
    base64 = null;
  }
  window.ReactNativeWebView.postMessage(JSON.stringify({
    type: 'invoice-pdf', key: key, base64: base64
  }));
})(); true;`;

const storageKey = (userId: string): string => `carrefour-invoices:${userId}`;

/** Factures déjà traitées, ou `null` si le compte n'a jamais été lié. */
export const loadKnownInvoices = async (
  userId: string,
): Promise<string[] | null> => {
  const stored: string | null = await AsyncStorage.getItem(storageKey(userId));
  if (stored === null) return null;
  const keys = StoredKeysSchema.safeParse(parseJson(stored));
  return keys.success ? keys.data : null;
};

export const saveKnownInvoices = (
  userId: string,
  keys: string[],
): Promise<void> =>
  AsyncStorage.setItem(storageKey(userId), JSON.stringify(keys));

export const forgetKnownInvoices = (userId: string): Promise<void> =>
  AsyncStorage.removeItem(storageKey(userId));
