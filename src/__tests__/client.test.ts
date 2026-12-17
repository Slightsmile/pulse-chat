import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { ApiError } from '../api/apiError';
import { login } from '../api/auth.service';
import { fetchMessages, sendMessage } from '../api/chat.service';
import {
  client,
  resetUnauthorizedGuardForTests,
  setUnauthorizedHandler,
  type UnauthorizedHandler,
} from '../api/client';
import { fetchDashboard } from '../api/dashboard.service';
import { fetchHomeContent } from '../api/public.service';
import { AUTH_STORAGE_KEY, readStoredSession, writeStoredSession } from '../api/tokenStore';
import type {
  ApiErrorBody,
  ChatMessage,
  ChatResponse,
  DashboardResponse,
  HomeResponse,
} from '../types/api.types';

const session = { token: 'test-token-123', username: 'candidate-slighsmile' };

const homeFixture: HomeResponse = {
  title: 'Meet Aria, your AI assistant',
  tagline: 'Ask questions, get answers fast, any time of day.',
  features: [
    { id: 'f1', title: 'Instant answers', description: 'Get a reply in seconds.', icon: 'bolt' },
  ],
  stats: [{ label: 'Happy users', value: '12,400+' }],
  announcements: [{ id: 'a1', title: 'Streaming is live', date: '2026-12-01' }],
};

const dashboardFixture: DashboardResponse = {
  user: {
    username: 'candidate-slighsmile',
    displayName: 'Slighsmile',
    email: 'candidate-slighsmile@example.com',
    role: 'Member',
  },
  stats: [{ label: 'Messages sent', value: 4 }],
  recentActivity: [
    {
      id: 'r1',
      type: 'login',
      description: 'Signed in',
      timestamp: '2026-12-16T12:44:49.541Z',
    },
  ],
};

const messagesFixture: ChatMessage[] = [
  {
    id: 'm1',
    role: 'bot',
    content: "Hi! I'm your assistant.",
    timestamp: '2026-12-16T11:45:41.747Z',
  },
];

const serverErrorBody: ApiErrorBody = {
  status: 500,
  error: 'Internal Server Error',
  message: 'Simulated server error, please retry',
  timestamp: '2026-12-16T12:46:04.810Z',
};

const expiredTokenBody: ApiErrorBody = {
  status: 401,
  error: 'Unauthorized',
  message: 'Token expired, please log in again',
  timestamp: '2026-12-16T12:46:01.187Z',
};

let mock: MockAdapter;
let unauthorizedHandler: Mock<UnauthorizedHandler>;

function authHeaderOf(request: unknown): unknown {
  if (typeof request !== 'object' || request === null) {
    return undefined;
  }
  const headers = (request as { headers?: Record<string, unknown> }).headers;
  return headers?.['Authorization'];
}

beforeEach(() => {
  localStorage.clear();
  resetUnauthorizedGuardForTests();
  mock = new MockAdapter(client);
  unauthorizedHandler = vi.fn<UnauthorizedHandler>();
  setUnauthorizedHandler(unauthorizedHandler);
});

afterEach(() => {
  mock.restore();
  setUnauthorizedHandler(null);
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('request interceptor', () => {
  it('attaches the stored Bearer token to protected requests', async () => {
    writeStoredSession(session);
    mock.onGet('/api/dashboard').reply(200, dashboardFixture);

    const dashboard = await fetchDashboard();

    expect(authHeaderOf(mock.history.get[0])).toBe(`Bearer ${session.token}`);
    expect(dashboard.user.username).toBe('candidate-slighsmile');
  });

  it('attaches the current token when storage reads and writes fail', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ ...session, token: 'stale-token' }));
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage full', 'QuotaExceededError');
    });
    writeStoredSession(session);
    mock.onGet('/api/dashboard').reply(200, dashboardFixture);

    await fetchDashboard();

    expect(authHeaderOf(mock.history.get[0])).toBe(`Bearer ${session.token}`);
  });

  it('attaches the Bearer token to chat requests', async () => {
    writeStoredSession(session);
    mock.onGet('/api/messages').reply(200, messagesFixture);
    mock.onPost('/api/chat').reply(200, { reply: 'Hello!' } satisfies ChatResponse);

    const history = await fetchMessages();
    const reply = await sendMessage({ message: 'Hi' });

    expect(authHeaderOf(mock.history.get[0])).toBe(`Bearer ${session.token}`);
    expect(authHeaderOf(mock.history.post[0])).toBe(`Bearer ${session.token}`);
    expect(history).toHaveLength(1);
    expect(reply.reply).toBe('Hello!');
  });

  it('never sends Authorization to public or login endpoints, even with a stored session', async () => {
    writeStoredSession(session);
    mock.onGet('/api/public/home').reply(200, homeFixture);
    mock.onPost('/api/auth/login').reply(200, { token: 'fresh-token' });

    const home = await fetchHomeContent();
    const result = await login({ username: 'candidate-slighsmile', password: 'password123' });

    expect(authHeaderOf(mock.history.get[0])).toBeUndefined();
    expect(authHeaderOf(mock.history.post[0])).toBeUndefined();
    expect(home.features).toHaveLength(1);
    expect(result.token).toBe('fresh-token');
  });
});

describe('response interceptor — error normalization', () => {
  it('normalizes the backend error envelope into a typed ApiError', async () => {
    writeStoredSession(session);
    mock.onPost('/api/chat').reply(500, serverErrorBody);

    const error: unknown = await sendMessage({ message: 'hello' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 500,
      error: 'Internal Server Error',
      message: 'Simulated server error, please retry',
      timestamp: '2026-12-16T12:46:04.810Z',
      isNetworkError: false,
      isCanceled: false,
    });
  });

  it('falls back to a generic message when the error body is not the standard envelope', async () => {
    writeStoredSession(session);
    mock.onGet('/api/dashboard').reply(502, '<html>Bad Gateway</html>');

    const error: unknown = await fetchDashboard().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, message: 'Request failed with status 502.' });
  });

  it('maps network failures to an ApiError with no HTTP status', async () => {
    writeStoredSession(session);
    mock.onGet('/api/dashboard').networkError();

    const error: unknown = await fetchDashboard().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: null, error: 'Network Error', isNetworkError: true });
  });
});

describe('response interceptor — 401 handling', () => {
  it('clears the session and notifies the global handler once when protected requests return 401', async () => {
    writeStoredSession(session);
    mock.onGet('/api/dashboard').reply(401, expiredTokenBody);
    mock.onGet('/api/messages').reply(401, expiredTokenBody);

    const results = await Promise.allSettled([fetchDashboard(), fetchMessages()]);

    expect(results.every((result) => result.status === 'rejected')).toBe(true);
    expect(unauthorizedHandler).toHaveBeenCalledTimes(1);
    expect(unauthorizedHandler).toHaveBeenCalledWith({ hadToken: true });
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(readStoredSession()).toBeNull();
  });

  it.each(['blocked storage', 'failed removal'])(
    'clears memory and deduplicates 401s with %s',
    async (failure) => {
      writeStoredSession(session);
      if (failure === 'blocked storage') {
        vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
          throw new DOMException('Storage blocked', 'SecurityError');
        });
      } else {
        vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
          throw new DOMException('Storage blocked', 'SecurityError');
        });
      }
      mock.onGet('/api/dashboard').reply(401, expiredTokenBody);
      mock.onGet('/api/messages').reply(401, expiredTokenBody);

      const results = await Promise.allSettled([fetchDashboard(), fetchMessages()]);

      expect(results.every((result) => result.status === 'rejected')).toBe(true);
      expect(
        mock.history.get.every((request) => authHeaderOf(request) === `Bearer ${session.token}`),
      ).toBe(true);
      expect(unauthorizedHandler).toHaveBeenCalledExactlyOnceWith({ hadToken: true });
      expect(readStoredSession()).toBeNull();

      await fetchDashboard().catch(() => undefined);
      expect(authHeaderOf(mock.history.get[2])).toBeUndefined();
      expect(unauthorizedHandler).toHaveBeenCalledTimes(1);

      writeStoredSession({ ...session, token: 'second-token' });
      await fetchDashboard().catch(() => undefined);
      expect(authHeaderOf(mock.history.get[3])).toBe('Bearer second-token');
      expect(unauthorizedHandler).toHaveBeenCalledTimes(2);
      expect(readStoredSession()).toBeNull();
    },
  );

  it('does not fire the global handler for a failed login (wrong password is a form error)', async () => {
    const invalidCredentials: ApiErrorBody = {
      status: 401,
      error: 'Unauthorized',
      message: 'Invalid username or password',
      timestamp: '2026-12-16T12:45:39.428Z',
    };
    mock.onPost('/api/auth/login').reply(401, invalidCredentials);

    const error: unknown = await login({
      username: 'candidate-slighsmile',
      password: 'wrong',
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, message: 'Invalid username or password' });
    expect(unauthorizedHandler).not.toHaveBeenCalled();
  });

  it('handles a later expiry for a new session after the first one was already handled', async () => {
    writeStoredSession(session);
    mock.onGet('/api/dashboard').reply(401, expiredTokenBody);

    await fetchDashboard().catch(() => undefined);
    expect(unauthorizedHandler).toHaveBeenCalledTimes(1);

    // User logs in again: a brand-new token must be able to trigger the handler again.
    const secondSession = { token: 'second-token-456', username: 'candidate-slighsmile' };
    writeStoredSession(secondSession);

    await fetchDashboard().catch(() => undefined);
    expect(unauthorizedHandler).toHaveBeenCalledTimes(2);
  });
});
