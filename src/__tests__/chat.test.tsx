import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { client, resetUnauthorizedGuardForTests } from '../api/client';
import { AUTH_STORAGE_KEY, writeStoredSession } from '../api/tokenStore';
import { AuthProvider } from '../context/AuthProvider';
import type { ApiErrorBody, ChatMessage, ChatResponse } from '../types/api.types';

const session = { token: 'test-token', username: 'candidate-slighsmile' };

const historyFixture: ChatMessage[] = [
  {
    id: 'm1',
    role: 'bot',
    content: "Hi! I'm your assistant. How can I help today?",
    timestamp: '2026-12-16T11:45:41.747Z',
  },
  {
    id: 'm2',
    role: 'user',
    content: 'Hello! Can you tell me what you can do?',
    timestamp: '2026-12-16T11:46:01.747Z',
  },
];

const serverError: ApiErrorBody = {
  status: 500,
  error: 'Internal Server Error',
  message: 'Simulated server error, please retry',
  timestamp: '2026-12-16T12:46:04.810Z',
};

const expiredTokenError: ApiErrorBody = {
  status: 401,
  error: 'Unauthorized',
  message: 'Token expired, please log in again',
  timestamp: '2026-12-16T12:46:01.187Z',
};

let mock: MockAdapter;

function renderChat(withSession = true) {
  if (withSession) {
    writeStoredSession(session);
  }
  return render(
    <MemoryRouter initialEntries={['/chat']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

function sseResponse(stream: string, status = 200): Response {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(stream);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      // Deliver in awkward chunks to prove the parser buffers partial events.
      controller.enqueue(bytes.slice(0, 24));
      controller.enqueue(bytes.slice(24, 57));
      controller.enqueue(bytes.slice(57));
      controller.close();
    },
  });
  return new Response(body, { status, headers: { 'Content-Type': 'text/event-stream' } });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetUnauthorizedGuardForTests();
  mock = new MockAdapter(client);
  mock.onGet('/api/messages').reply(200, historyFixture);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  mock.restore();
  localStorage.clear();
  sessionStorage.clear();
});

describe('chat history hydration', () => {
  it('renders the history returned by GET /api/messages', async () => {
    renderChat();

    expect(
      await screen.findByText("Hi! I'm your assistant. How can I help today?"),
    ).toBeInTheDocument();
    expect(screen.getByText('Hello! Can you tell me what you can do?')).toBeInTheDocument();
  });

  it('shows an empty state when there is no history', async () => {
    mock.onGet('/api/messages').reply(200, []);
    renderChat();

    expect(
      await screen.findByText('No messages yet. Say hello to start the conversation.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toBeEnabled();
  });

  it('shows a retryable error when history fails to load and recovers on Retry', async () => {
    const user = userEvent.setup();
    mock.resetHandlers();
    mock
      .onGet('/api/messages')
      .replyOnce(500, serverError)
      .onGet('/api/messages')
      .replyOnce(200, historyFixture);
    renderChat();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Simulated server error, please retry',
    );
    expect(screen.getByLabelText('Message')).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByText("Hi! I'm your assistant. How can I help today?"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toBeEnabled();
  });
});

describe('sending messages', () => {
  it('shows the optimistic user bubble and typing indicator, then the bot reply', async () => {
    const user = userEvent.setup();
    let resolveChat: ((value: [number, ChatResponse]) => void) | undefined;
    mock.onPost('/api/chat').reply(
      () =>
        new Promise<[number, ChatResponse]>((resolve) => {
          resolveChat = resolve;
        }),
    );
    renderChat();

    const input = await screen.findByLabelText('Message');
    await user.type(input, 'Hello there');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(screen.getByText('Hello there')).toBeInTheDocument();
    expect(await screen.findByText('Aria is typing…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(input).toBeDisabled();
    expect(input).toHaveValue('');

    expect(resolveChat).toBeDefined();
    await act(async () => {
      resolveChat?.([200, { reply: 'Hi, I am Aria.' }]);
    });

    expect(await screen.findByText('Hi, I am Aria.')).toBeInTheDocument();
    expect(screen.queryByText('Aria is typing…')).not.toBeInTheDocument();
    expect(input).toBeEnabled();
  });

  it('marks a failed message with an inline error and Retry, and retries without duplicating the bubble', async () => {
    const user = userEvent.setup();
    mock.onPost('/api/chat').replyOnce(500, serverError).onPost('/api/chat').replyOnce(200, {
      reply: 'Recovered reply',
    });
    renderChat();

    const input = await screen.findByLabelText('Message');
    await user.type(input, 'Will fail once');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Simulated server error, please retry')).toBeInTheDocument();
    const retryButton = screen.getByRole('button', { name: 'Retry' });

    await user.click(retryButton);

    expect(await screen.findByText('Recovered reply')).toBeInTheDocument();
    expect(screen.getAllByText('Will fail once')).toHaveLength(1);
    expect(screen.queryByText('Simulated server error, please retry')).not.toBeInTheDocument();
    expect(mock.history.post.filter((request) => request.url === '/api/chat')).toHaveLength(2);
  });

  it('disables Send for empty or whitespace-only input and sends with Enter', async () => {
    const user = userEvent.setup();
    mock.onPost('/api/chat').reply(200, { reply: 'Enter worked' });
    renderChat();

    const input = await screen.findByLabelText('Message');
    const sendButton = screen.getByRole('button', { name: 'Send' });

    expect(sendButton).toBeDisabled();
    await user.type(input, '   ');
    expect(sendButton).toBeDisabled();

    await user.clear(input);
    await user.type(input, 'Hello from Enter{Enter}');

    expect(await screen.findByText('Enter worked')).toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  it('keeps Shift+Enter as a newline instead of sending', async () => {
    const user = userEvent.setup();
    renderChat();

    const input = await screen.findByLabelText('Message');
    await user.type(input, 'line one{Shift>}{Enter}{/Shift}line two');

    expect(input).toHaveValue('line one\nline two');
    expect(mock.history.post).toHaveLength(0);
  });
});

describe('streaming replies (bonus)', () => {
  it('streams the reply word by word through fetch and sends the Bearer header', async () => {
    const user = userEvent.setup();
    const sse =
      'event:token\ndata:{"token":"Hel"}\n\nevent:token\ndata:{"token":"lo "}\n\nevent:token\ndata:{"token":"there"}\n\nevent:done\ndata:{"id":"srv-1"}\n\n';
    const fetchMock = vi.fn().mockResolvedValue(sseResponse(sse));
    vi.stubGlobal('fetch', fetchMock);
    renderChat();

    await user.click(await screen.findByLabelText('Stream replies'));
    const input = await screen.findByLabelText('Message');
    await user.type(input, 'Stream this');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Hello there')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.test.invalid/api/chat/stream');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer test-token' });
    expect(init.body).toBe(JSON.stringify({ message: 'Stream this' }));
    expect(screen.queryByText('Aria is typing…')).not.toBeInTheDocument();
  });

  it('falls back to POST /api/chat when the stream fails before any token', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(serverError), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    mock.onPost('/api/chat').reply(200, { reply: 'Fallback reply' });
    renderChat();

    await user.click(await screen.findByLabelText('Stream replies'));
    const input = await screen.findByLabelText('Message');
    await user.type(input, 'Try stream');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Fallback reply')).toBeInTheDocument();
    expect(mock.history.post.filter((request) => request.url === '/api/chat')).toHaveLength(1);
  });

  it('falls back after a stream timeout before any token and re-enables the composer', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(init.signal?.reason), {
              once: true,
            });
          }),
      ),
    );
    mock.onPost('/api/chat').reply(200, { reply: 'Recovered after timeout' });
    renderChat();
    await user.click(await screen.findByLabelText('Stream replies'));
    const input = await screen.findByLabelText('Message');
    await user.type(input, 'Slow stream');
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    vi.useRealTimers();

    expect(await screen.findByText('Recovered after timeout')).toBeInTheDocument();
    expect(input).toBeEnabled();
    expect(screen.getAllByText('Slow stream')).toHaveLength(1);
    expect(mock.history.post.filter((request) => request.url === '/api/chat')).toHaveLength(1);
  });

  it('removes a stalled partial reply and allows retry without duplicating the user bubble', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockImplementationOnce((_url: string, init: RequestInit) =>
        Promise.resolve(
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(
                  new TextEncoder().encode('event:token\ndata:{"token":"Unfinished reply"}\n\n'),
                );
                init.signal?.addEventListener(
                  'abort',
                  () => controller.error(init.signal?.reason),
                  {
                    once: true,
                  },
                );
              },
            }),
          ),
        ),
      )
      .mockResolvedValueOnce(
        sseResponse(
          'event:token\ndata:{"token":"Retry succeeded"}\n\nevent:done\ndata:{"id":"retry-1"}\n\n',
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderChat();
    await user.click(await screen.findByLabelText('Stream replies'));
    const input = await screen.findByLabelText('Message');
    await user.type(input, 'Partial stream');
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('Unfinished reply')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    vi.useRealTimers();

    expect(screen.queryByText('Unfinished reply')).not.toBeInTheDocument();
    expect(screen.getByText('The reply took too long. Please retry.')).toBeInTheDocument();
    expect(input).toBeEnabled();
    expect(mock.history.post).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Retry succeeded')).toBeInTheDocument();
    expect(screen.getAllByText('Partial stream')).toHaveLength(1);
    expect(input).toBeEnabled();
  });

  it('does not fall back when navigation cancels the stream', async () => {
    const user = userEvent.setup();
    let transportSignal: AbortSignal | null | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => {
        transportSignal = init.signal;
        return new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
        });
      }),
    );
    const view = renderChat();
    await user.click(await screen.findByLabelText('Stream replies'));
    await user.type(await screen.findByLabelText('Message'), 'Canceled stream');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    view.unmount();
    await act(async () => undefined);

    expect(transportSignal?.aborted).toBe(true);
    expect(mock.history.post).toHaveLength(0);
  });

  it('triggers the same global 401 handling when the stream endpoint returns 401', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(expiredTokenError), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    renderChat();

    await user.click(await screen.findByLabelText('Stream replies'));
    const input = await screen.findByLabelText('Message');
    await user.type(input, 'Stream will expire');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(
      await screen.findByRole('heading', { name: 'Log in to Pulse Chat' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Session expired. Please log in again.')).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });
});

describe('expired token on the 5th chat request', () => {
  it('redirects to login with the expired notice and preserves the message as a draft', async () => {
    const user = userEvent.setup();
    mock.onPost('/api/chat').reply(401, expiredTokenError);
    renderChat();

    const input = await screen.findByLabelText('Message');
    await user.type(input, 'This triggers a 401');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(
      await screen.findByRole('heading', { name: 'Log in to Pulse Chat' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Session expired. Please log in again.')).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem('pulse-chat.pending-draft')).toBe('This triggers a 401');
  });

  it('prefills the composer with the saved draft after the user logs back in', async () => {
    sessionStorage.setItem('pulse-chat.pending-draft', 'Restored message');
    renderChat();

    const input = await screen.findByLabelText('Message');
    await waitFor(() => expect(input).toHaveValue('Restored message'));
    expect(sessionStorage.getItem('pulse-chat.pending-draft')).toBeNull();
  });
});
