import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { streamMessage } from '../api/chat.service';
import { writeStoredSession } from '../api/tokenStore';

const session = { token: 'stream-token', username: 'candidate-stream' };
const completedReply =
  'event:token\ndata:{"token":"Hello"}\n\nevent:done\ndata:{"id":"reply-1"}\n\n';

function stalledResponse(signal: AbortSignal, initial = '', status = 200): Response {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        if (initial) {
          controller.enqueue(new TextEncoder().encode(initial));
        }
        signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
      },
    }),
    { status },
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  writeStoredSession(session);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('stream deadline', () => {
  it.each(['headers', 'body', 'error body'])('times out stalled %s as retryable', async (phase) => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => {
        const signal = init.signal as AbortSignal;
        if (phase === 'headers') {
          return new Promise<Response>((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
          });
        }
        return Promise.resolve(stalledResponse(signal, '', phase === 'error body' ? 500 : 200));
      }),
    );
    const caller = new AbortController();
    const result = streamMessage({ message: 'Hello' }, { onToken: vi.fn() }, caller.signal).catch(
      (error: unknown) => error,
    );

    await vi.advanceTimersByTimeAsync(30_000);

    expect(await result).toMatchObject({
      error: 'Stream Timeout',
      message: 'The reply took too long. Please retry.',
      isCanceled: false,
    });
    expect(caller.signal.aborted).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('preserves partial tokens before reporting a timeout', async () => {
    const onToken = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) =>
        Promise.resolve(
          stalledResponse(init.signal as AbortSignal, 'event:token\ndata:{"token":"Partial"}\n\n'),
        ),
      ),
    );
    const result = streamMessage({ message: 'Hello' }, { onToken }).catch(
      (error: unknown) => error,
    );

    await vi.advanceTimersByTimeAsync(30_000);

    expect(onToken).toHaveBeenCalledWith('Partial');
    expect(await result).toMatchObject({ error: 'Stream Timeout', isCanceled: false });
  });

  it('finishes on done without waiting for the server to close the connection', async () => {
    const cancel = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode(completedReply));
            },
            cancel,
          }),
        ),
      ),
    );
    const caller = new AbortController();
    const removeListener = vi.spyOn(caller.signal, 'removeEventListener');
    const onToken = vi.fn();

    await expect(streamMessage({ message: 'Hello' }, { onToken }, caller.signal)).resolves.toEqual({
      id: 'reply-1',
    });

    expect(onToken).toHaveBeenCalledWith('Hello');
    expect(cancel).toHaveBeenCalledOnce();
    expect(removeListener).toHaveBeenCalledWith('abort', expect.any(Function));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('forwards caller cancellation and cleans up the deadline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) =>
        Promise.resolve(stalledResponse(init.signal as AbortSignal)),
      ),
    );
    const caller = new AbortController();
    const result = streamMessage({ message: 'Hello' }, { onToken: vi.fn() }, caller.signal).catch(
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(0);

    caller.abort();

    expect(await result).toMatchObject({ error: 'Canceled', isCanceled: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('honors an already canceled caller before fetching', async () => {
    const fetchMock = vi.fn((_url: string, init: RequestInit) => {
      if (init.signal?.aborted) {
        return Promise.reject(init.signal.reason);
      }
      throw new Error('Expected an aborted signal');
    });
    vi.stubGlobal('fetch', fetchMock);
    const caller = new AbortController();
    caller.abort();

    await expect(
      streamMessage({ message: 'Hello' }, { onToken: vi.fn() }, caller.signal),
    ).rejects.toMatchObject({ isCanceled: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cleans up after network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(streamMessage({ message: 'Hello' }, { onToken: vi.fn() })).rejects.toMatchObject({
      error: 'Network Error',
      isNetworkError: true,
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('sends the memory-only token when persistence is blocked', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage is full', 'QuotaExceededError');
    });
    writeStoredSession({ ...session, token: 'memory-only-token' });
    const fetchMock = vi.fn().mockResolvedValue(new Response(completedReply));
    vi.stubGlobal('fetch', fetchMock);

    await streamMessage({ message: 'Hello' }, { onToken: vi.fn() });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat/stream'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer memory-only-token' }),
      }),
    );
  });
});
