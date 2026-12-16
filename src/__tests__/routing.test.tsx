import { cleanup, render, screen } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { MemoryRouter, type InitialEntry } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { client, resetUnauthorizedGuardForTests } from '../api/client';
import { writeStoredSession } from '../api/tokenStore';
import { AuthProvider } from '../context/AuthProvider';

const session = { token: 'valid-token', username: 'candidate-slighsmile' };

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
  mock.onGet('/api/messages').reply(200, []);
});

afterEach(() => {
  cleanup();
  mock.restore();
  localStorage.clear();
});

describe('route protection', () => {
  it('redirects unauthenticated visitors from /dashboard to the login screen', () => {
    renderAt('/dashboard');

    expect(screen.getByRole('heading', { name: 'Log in to Pulse Chat' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Welcome back' })).not.toBeInTheDocument();
  });

  it('redirects unauthenticated visitors from /chat to the login screen', () => {
    renderAt('/chat');

    expect(screen.getByRole('heading', { name: 'Log in to Pulse Chat' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Chat with Aria' })).not.toBeInTheDocument();
  });

  it('lets an authenticated user open /dashboard and shows the session in the navbar', () => {
    writeStoredSession(session);
    renderAt('/dashboard');

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('candidate-slighsmile')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('lets an authenticated user open /chat', async () => {
    writeStoredSession(session);
    renderAt('/chat');

    expect(screen.getByRole('heading', { name: 'Chat with Aria' })).toBeInTheDocument();
    expect(
      await screen.findByText('No messages yet. Say hello to start the conversation.'),
    ).toBeInTheDocument();
  });

  it('sends an already-authenticated user away from /login to the dashboard', () => {
    writeStoredSession(session);
    renderAt('/login');

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });
});

describe('login notices and 404', () => {
  it('shows the session-expired notice when redirected after a 401', () => {
    renderAt({
      pathname: '/login',
      state: { reason: 'expired', from: { pathname: '/dashboard', search: '' } },
    });

    expect(screen.getByText('Session expired. Please log in again.')).toBeInTheDocument();
  });

  it('renders the 404 page for unknown routes', () => {
    renderAt('/does-not-exist');

    expect(
      screen.getByRole('heading', { name: 'This page took a wrong turn' }),
    ).toBeInTheDocument();
  });
});
