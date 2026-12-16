import { client, API_BASE_URL, triggerUnauthorizedHandling } from './client';
import { ApiError, isApiErrorBody } from './apiError';
import { createSseParser } from './sseParser';
import { getStoredToken } from './tokenStore';
import type { ChatMessage, ChatRequest, ChatResponse } from '../types/api.types';

/** GET /api/messages — chat history for the logged-in user (Bearer required). */
export async function fetchMessages(signal?: AbortSignal): Promise<ChatMessage[]> {
  const response = await client.get<ChatMessage[]>('/api/messages', { signal });
  return response.data;
}

/** POST /api/chat — sends one message; ~20% simulated 500s and a one-time 401 on the 5th call. */
export async function sendMessage(
  payload: ChatRequest,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const response = await client.post<ChatResponse>('/api/chat', payload, { signal });
  return response.data;
}

export interface StreamMessageHandlers {
  /** Called for every `token` event as soon as it arrives. */
  onToken: (token: string) => void;
}

export interface StreamMessageResult {
  /** Server-generated id of the completed bot message (`done` event). */
  id: string;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * POST /api/chat/stream — reads the SSE reply with `fetch` + `ReadableStream` because
 * `EventSource` cannot send an Authorization header or a POST body.
 *
 * Error parity with the Axios interceptor: a JSON error envelope becomes an `ApiError`,
 * and a 401 triggers the exact same global unauthorized handler before rejecting.
 */
export async function streamMessage(
  payload: ChatRequest,
  handlers: StreamMessageHandlers,
  signal?: AbortSignal,
): Promise<StreamMessageResult> {
  const token = getStoredToken();

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (error: unknown) {
    if (isAbortError(error) || signal?.aborted) {
      throw new ApiError({
        status: null,
        error: 'Canceled',
        message: 'The request was canceled.',
        isCanceled: true,
      });
    }
    throw new ApiError({
      status: null,
      error: 'Network Error',
      message: 'Unable to reach the server. Check your connection and try again.',
      isNetworkError: true,
    });
  }

  if (!response.ok) {
    const errorBody: unknown = await response.json().catch(() => null);
    const apiError = isApiErrorBody(errorBody)
      ? new ApiError({
          status: errorBody.status,
          error: errorBody.error,
          message: errorBody.message,
          timestamp: errorBody.timestamp,
        })
      : new ApiError({
          status: response.status,
          error: response.statusText || 'Request Failed',
          message: `Request failed with status ${response.status}.`,
        });

    if (response.status === 401) {
      triggerUnauthorizedHandling();
    }
    throw apiError;
  }

  if (!response.body) {
    throw new ApiError({
      status: response.status,
      error: 'Stream Unavailable',
      message: 'The server did not return a readable stream. Please retry.',
    });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const result: StreamMessageResult = { id: '' };
  const parser = createSseParser((event) => {
    if (event.type === 'token') {
      handlers.onToken(event.token);
    } else {
      result.id = event.id;
    }
  });

  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        break;
      }
      parser.feed(decoder.decode(chunk.value, { stream: true }));
    }
    parser.feed(decoder.decode());
    parser.flush();
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (isAbortError(error) || signal?.aborted) {
      throw new ApiError({
        status: null,
        error: 'Canceled',
        message: 'The request was canceled.',
        isCanceled: true,
      });
    }
    throw new ApiError({
      status: null,
      error: 'Stream Interrupted',
      message: 'The connection was interrupted while receiving the reply. Please retry.',
    });
  } finally {
    reader.releaseLock();
  }

  if (result.id === '') {
    throw new ApiError({
      status: null,
      error: 'Incomplete Stream',
      message: 'The reply stream ended before it finished. Please retry.',
    });
  }

  return result;
}
