import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, type InitialEntry } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { writeStoredSession } from '../api/tokenStore';
import { AuthProvider } from '../context/AuthProvider';

const session = { token: 'valid-token', username: 'candidate-slighsmile' };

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
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('route protection', () => {
  it('redirects unauthenticated visitors from /dashboard to the login screen', () => {
    renderAt('/dashboard');

    expect(screen.getByRole('heading', { name: 'Log in to Pulse Chat' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument();
  });

  it('redirects unauthenticated visitors from /chat to the login screen', () => {
    renderAt('/chat');

    expect(screen.getByRole('heading', { name: 'Log in to Pulse Chat' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Chat' })).not.toBeInTheDocument();
  });

  it('lets an authenticated user open /dashboard and shows the session in the navbar', () => {
    writeStoredSession(session);
    renderAt('/dashboard');

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('candidate-slighsmile')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('lets an authenticated user open /chat', () => {
    writeStoredSession(session);
    renderAt('/chat');

    expect(screen.getByRole('heading', { name: 'Chat' })).toBeInTheDocument();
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
