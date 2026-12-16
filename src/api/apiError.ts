/** Normalized error thrown by every layer of the API client. */
export interface ApiErrorInit {
  /** HTTP status, or `null` when the request never reached the server (network/cancel). */
  status: number | null;
  /** Short machine-readable error name, e.g. "Internal Server Error". */
  error: string;
  /** Human-readable message safe to show in the UI. */
  message: string;
  /** ISO-8601 timestamp from the backend, when available. */
  timestamp?: string | null;
  /** True when the request failed before receiving an HTTP response. */
  isNetworkError?: boolean;
  /** True when the request was aborted via `AbortSignal` — callers should ignore it. */
  isCanceled?: boolean;
}

export class ApiError extends Error {
  readonly status: number | null;
  readonly error: string;
  readonly timestamp: string | null;
  readonly isNetworkError: boolean;
  readonly isCanceled: boolean;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.error = init.error;
    this.timestamp = init.timestamp ?? null;
    this.isNetworkError = init.isNetworkError ?? false;
    this.isCanceled = init.isCanceled ?? false;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Narrowing guard for the backend `{ status, error, message, timestamp }` envelope. */
export function isApiErrorBody(value: unknown): value is ApiErrorBodyLike {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record['status'] === 'number' &&
    typeof record['error'] === 'string' &&
    typeof record['message'] === 'string' &&
    typeof record['timestamp'] === 'string'
  );
}

interface ApiErrorBodyLike {
  status: number;
  error: string;
  message: string;
  timestamp: string;
}
