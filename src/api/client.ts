import axios, { AxiosError, type AxiosInstance } from 'axios';
import type { ApiErrorBody } from '../types/api.types';
import { ApiError, isApiErrorBody } from './apiError';
import { clearStoredSession, getStoredToken } from './tokenStore';

function readApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL;
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error(
      'Missing VITE_API_BASE_URL. Copy .env.example to .env.local and set the Chat Mock API base URL.',
    );
  }
  return raw.trim().replace(/\/+$/, '');
}

/** Normalized base URL used for every request. Throws at startup if the env var is missing. */
export const API_BASE_URL = readApiBaseUrl();

/**
 * Endpoints that must never carry a Bearer token and whose 401 must not trigger a global logout:
 * public content and the login call itself (a wrong password is a form error, not an expired session).
 */
const UNAUTHENTICATED_ENDPOINTS = ['/api/public/', '/api/auth/login'] as const;

export function isPublicEndpoint(url: string | undefined): boolean {
  if (!url) {
    return false;
  }
  return UNAUTHENTICATED_ENDPOINTS.some(
    (prefix) => url === prefix || url.startsWith(prefix) || url.startsWith(`${prefix}?`),
  );
}

export interface UnauthorizedInfo {
  /** True when a token was attached to the failed request (i.e. a session actually expired). */
  hadToken: boolean;
}

export type UnauthorizedHandler = (info: UnauthorizedInfo) => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let handledUnauthorizedKey: string | null = null;

/**
 * Registers the global 401 handler (called by AuthContext with `navigate`).
 * Returns an unregister function so tests and HMR clean up after themselves.
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

const NO_TOKEN_KEY = '(no-token)';

function notifyUnauthorized(): void {
  const token = getStoredToken();

  if (token !== null) {
    // Already handled an expiry for this exact token — ignore duplicate 401s.
    if (handledUnauthorizedKey === token) {
      return;
    }
    handledUnauthorizedKey = token;
    clearStoredSession();
    unauthorizedHandler?.({ hadToken: true });
    return;
  }

  // No token in storage: either a concurrent 401 from the wave we just handled
  // (the first 401 already cleared the session), or an unauthenticated call failing.
  if (handledUnauthorizedKey !== null) {
    return;
  }
  handledUnauthorizedKey = NO_TOKEN_KEY;
  unauthorizedHandler?.({ hadToken: false });
}

function toApiError(error: AxiosError): ApiError {
  if (error.code === AxiosError.ERR_CANCELED) {
    return new ApiError({
      status: null,
      error: 'Canceled',
      message: 'The request was canceled.',
      isCanceled: true,
    });
  }

  const response = error.response;
  if (!response) {
    return new ApiError({
      status: null,
      error: 'Network Error',
      message: 'Unable to reach the server. Check your connection and try again.',
      isNetworkError: true,
    });
  }

  const body: unknown = response.data;
  if (isApiErrorBody(body)) {
    return new ApiError({
      status: body.status,
      error: body.error,
      message: body.message,
      timestamp: body.timestamp,
    });
  }

  return new ApiError({
    status: response.status,
    error: response.statusText || 'Request Failed',
    message: `Request failed with status ${response.status}.`,
  });
}

/** Used by non-Axios transports (the SSE stream uses fetch) so they share the same 401 handling. */
export function triggerUnauthorizedHandling(): void {
  notifyUnauthorized();
}

export const client: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
  },
});

client.interceptors.request.use((config) => {
  if (!isPublicEndpoint(config.url)) {
    const token = getStoredToken();
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(
        error instanceof Error ? error : new Error('An unexpected error occurred.'),
      );
    }

    const apiError = toApiError(error);
    if (apiError.status === 401 && !isPublicEndpoint(error.config?.url)) {
      notifyUnauthorized();
    }
    return Promise.reject(apiError);
  },
);

/** Test seam: lets tests reset the 401 dedupe guard between cases. */
export function resetUnauthorizedGuardForTests(): void {
  handledUnauthorizedKey = null;
}

/** Re-exported so callers can type error payloads without importing the types module directly. */
export type { ApiErrorBody };
