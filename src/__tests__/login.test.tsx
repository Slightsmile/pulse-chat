import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { MemoryRouter, type InitialEntry } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { client, resetUnauthorizedGuardForTests } from '../api/client';
import { AUTH_STORAGE_KEY, readStoredSession, writeStoredSession } from '../api/tokenStore';
import { AuthProvider } from '../context/AuthProvider';
import type {
  ApiErrorBody,
  DashboardResponse,
  HomeResponse,
  LoginResponse,
} from '../types/api.types';

const homeFixture: HomeResponse = {
  title: 'Meet Aria, your AI assistant',
  tagline: 'Ask questions, get answers fast, any time of day.',
  features: [],
  stats: [],
  announcements: [],
};

const dashboardFixture: DashboardResponse = {
  user: {
    username: 'candidate-slighsmile',
    displayName: 'Slighsmile',
    email: 'candidate-slighsmile@example.com',
    role: 'Member',
  },
  stats: [],
  recentActivity: [],
};

const invalidCredentials: ApiErrorBody = {
  status: 401,
  error: 'Unauthorized',
  message: 'Invalid username or password',
  timestamp: '2026-12-16T12:45:39.428Z',
};

let mock: MockAdapter;

function renderAt(entry: InitialEntry) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  resetUnauthorizedGuardForTests();
  mock = new MockAdapter(client);
  mock.onGet('/api/public/home').reply(200, homeFixture);
  mock.onGet('/api/dashboard').reply(200, dashboardFixture);
  mock.onGet('/api/messages').reply(200, []);
});

afterEach(() => {
  cleanup();
  mock.restore();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('login flow', () => {
  it('logs in, stores the token and lands on the intended route', async () => {
    const user = userEvent.setup();
    mock.onPost('/api/auth/login').reply(200, { token: 'fresh-token' } satisfies LoginResponse);
    renderAt({
      pathname: '/login',
      state: { from: { pathname: '/chat', search: '' } },
    });

    await user.type(screen.getByLabelText('Username'), 'candidate-slighsmile');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Chat with Aria' })).toBeInTheDocument();
    expect(readStoredSession()).toEqual({
      token: 'fresh-token',
      username: 'candidate-slighsmile',
    });
    const loginRequest = mock.history.post[0];
    expect(loginRequest?.url).toBe('/api/auth/login');
    expect(loginRequest?.data).toBe(
      JSON.stringify({ username: 'candidate-slighsmile', password: 'password123' }),
    );
  });

  it('logs in, authenticates requests and logs out when storage is blocked', async () => {
    const user = userEvent.setup();
    const staleSession = { token: 'stale-token', username: 'previous-user' };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(staleSession));
    const getter = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });
    mock.onPost('/api/auth/login').reply(200, { token: 'memory-token' });
    const view = renderAt('/login');

    await user.type(screen.getByLabelText('Username'), 'candidate-slighsmile');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(
      await screen.findByRole('heading', { name: 'Welcome back, Slighsmile' }),
    ).toBeInTheDocument();
    expect(readStoredSession()).toEqual({
      token: 'memory-token',
      username: 'candidate-slighsmile',
    });
    expect(
      mock.history.get.find((request) => request.url === '/api/dashboard')?.headers?.[
        'Authorization'
      ],
    ).toBe('Bearer memory-token');

    view.unmount();
    renderAt('/dashboard');
    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: homeFixture.title })).toBeInTheDocument();
    expect(readStoredSession()).toBeNull();
    getter.mockRestore();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBe(JSON.stringify(staleSession));
    expect(readStoredSession()).toBeNull();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }),
    ).toBeInTheDocument();
  });

  it('defaults to the dashboard when there is no intended destination', async () => {
    const user = userEvent.setup();
    mock.onPost('/api/auth/login').reply(200, { token: 'fresh-token' });
    renderAt('/login');

    await user.type(screen.getByLabelText('Username'), 'candidate-slighsmile');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(
      await screen.findByRole('heading', { name: 'Welcome back, Slighsmile' }),
    ).toBeInTheDocument();
  });

  it('shows an inline error for invalid credentials without storing a session', async () => {
    const user = userEvent.setup();
    mock.onPost('/api/auth/login').reply(401, invalidCredentials);
    renderAt('/login');

    await user.type(screen.getByLabelText('Username'), 'candidate-slighsmile');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid username or password. Please try again.',
    );
    expect(screen.getByRole('heading', { name: 'Log in to Pulse Chat' })).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(mock.history.post).toHaveLength(1);
  });

  it('validates empty fields client-side and does not call the API', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByText('Enter your username.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(mock.history.post).toHaveLength(0);
  });

  it('rejects malformed usernames before calling the API', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(screen.getByLabelText('Username'), 'candidate jane!');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByText(/Use letters, digits, _ or -/)).toBeInTheDocument();
    expect(mock.history.post).toHaveLength(0);
  });
});

describe('logout', () => {
  it('clears the session and returns to the public home page', async () => {
    const user = userEvent.setup();
    writeStoredSession({ token: 'valid-token', username: 'candidate-slighsmile' });
    renderAt('/dashboard');

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: homeFixture.title })).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }),
    ).toBeInTheDocument();
  });
});
