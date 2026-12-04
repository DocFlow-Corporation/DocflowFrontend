import { config } from '../config';
import { tokenStore } from '../auth/tokenStore';
import type { AuthResponse } from './types';

export const AUTH_EXPIRED_EVENT = 'docflow:auth-expired';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    message: string,
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ProblemDetails {
  title?: string;
  detail?: string;
  message?: string;
  code?: string;
  termsVersionId?: string;
  termsVersion?: string;
  termsCode?: string;
  errors?: string[];
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  headers?: HeadersInit;
  anonymous?: boolean;
  retryOnUnauthorized?: boolean;
  signal?: AbortSignal;
}

let refreshPromise: Promise<boolean> | null = null;

function buildUrl(baseUrl: string, path: string) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

async function parseError(response: Response): Promise<ApiError> {
  let problem: ProblemDetails | null = null;

  try {
    problem = (await response.json()) as ProblemDetails;
  } catch {
    problem = null;
  }

  const message =
    problem?.detail ||
    problem?.message ||
    problem?.title ||
    `Запрос завершился с ошибкой ${response.status}.`;

  return new ApiError(
    response.status,
    message,
    problem?.code || problem?.title,
    problem
      ? {
          termsVersionId: problem.termsVersionId,
          termsVersion: problem.termsVersion,
          termsCode: problem.termsCode,
          errors: problem.errors,
        }
      : undefined,
  );
}

async function refreshSession(): Promise<boolean> {
  const refreshToken = tokenStore.refreshToken;

  if (!refreshToken) {
    return false;
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(
          buildUrl(config.identityApiUrl, '/api/v1/auth/refresh'),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
          },
        );

        if (!response.ok) {
          return false;
        }

        const auth = (await response.json()) as AuthResponse;
        tokenStore.set(auth);
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

function expireSession() {
  tokenStore.clear();
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
}

export async function apiRequest<T>(
  baseUrl: string,
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    headers: initialHeaders,
    anonymous = false,
    retryOnUnauthorized = true,
    signal,
  } = options;

  const headers = new Headers(initialHeaders);
  const accessToken = tokenStore.accessToken;

  if (!anonymous && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;

  try {
    response = await fetch(buildUrl(baseUrl, path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }

    throw new ApiError(
      0,
      'Не удалось связаться с сервером. Проверьте адрес API и сеть.',
      'NetworkError',
    );
  }

  if (response.status === 401 && !anonymous && retryOnUnauthorized) {
    const refreshed = await refreshSession();

    if (refreshed) {
      return apiRequest<T>(baseUrl, path, {
        ...options,
        retryOnUnauthorized: false,
      });
    }

    expireSession();
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';

  if (!contentType.includes('application/json')) {
    return (await response.text()) as unknown as T;
  }

  return (await response.json()) as T;
}

export async function apiBlob(
  baseUrl: string,
  path: string,
  retryOnUnauthorized = true,
): Promise<{ blob: Blob; fileName?: string }> {
  const headers = new Headers();
  const accessToken = tokenStore.accessToken;

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let response: Response;

  try {
    response = await fetch(buildUrl(baseUrl, path), { headers });
  } catch {
    throw new ApiError(
      0,
      'Не удалось скачать файл. Проверьте сеть.',
      'NetworkError',
    );
  }

  if (response.status === 401 && retryOnUnauthorized) {
    const refreshed = await refreshSession();

    if (refreshed) {
      return apiBlob(baseUrl, path, false);
    }

    expireSession();
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  const disposition = response.headers.get('content-disposition') || '';
  const fileNameMatch = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);

  return {
    blob: await response.blob(),
    fileName: fileNameMatch ? decodeURIComponent(fileNameMatch[1]) : undefined,
  };
}
