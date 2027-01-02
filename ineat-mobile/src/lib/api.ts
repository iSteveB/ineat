import { z } from 'zod';

import { API_URL } from '@/lib/api-url';
import { authClient } from '@/lib/auth-client';

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_ERROR = 'L’opération a échoué. Réessayez dans un instant.';
const NETWORK_ERROR =
  'InEat ne répond pas. Vérifiez votre connexion internet, puis réessayez.';
const SESSION_ERROR = 'Votre session InEat a expiré. Reconnectez-vous.';

const ErrorResponseSchema = z.object({
  message: z.string(),
  code: z.string().optional(),
});

/** Erreur dont le message peut être montré tel quel. */
export class ApiError extends Error {}
export class ApiNetworkError extends ApiError {}
/** Fonction absente de la formule en cours. */
export class ApiForbiddenError extends ApiError {}
/** Plus de place pour un nouveau produit avec la formule en cours. */
export class StockFullError extends ApiForbiddenError {}

export const getErrorMessage = (error: unknown): string =>
  error instanceof ApiError ? error.message : DEFAULT_ERROR;

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
};

export const requestApi = async (
  path: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<unknown> => {
  const controller = new AbortController();
  const timer = setTimeout((): void => controller.abort(), timeoutMs);
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        ...(typeof init.body === 'string'
          ? { 'content-type': 'application/json' }
          : {}),
        cookie: authClient.getCookie(),
      },
      credentials: 'omit',
      signal: controller.signal,
    });
    body = await readJson(response);
  } catch {
    throw new ApiNetworkError(NETWORK_ERROR);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401) throw new ApiError(SESSION_ERROR);
  if (!response.ok) {
    const error = ErrorResponseSchema.safeParse(body);
    const message: string = error.success ? error.data.message : DEFAULT_ERROR;
    if (error.data?.code === 'INVENTORY_LIMIT_REACHED') {
      throw new StockFullError(message);
    }
    throw response.status === 403
      ? new ApiForbiddenError(message)
      : new ApiError(message);
  }
  return body;
};

/** Requête dont la réponse est vérifiée par un schéma. */
export const fetchApi = async <Schema extends z.ZodTypeAny>(
  schema: Schema,
  path: string,
  init?: RequestInit,
  timeoutMs?: number,
): Promise<z.output<Schema>> => {
  const parsed = schema.safeParse(await requestApi(path, init, timeoutMs));
  if (!parsed.success) throw new ApiError(DEFAULT_ERROR);
  return parsed.data as z.output<Schema>;
};
