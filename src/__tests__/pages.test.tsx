import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { client, resetUnauthorizedGuardForTests } from '../api/client';
import { writeStoredSession } from '../api/tokenStore';
import { AuthProvider } from '../context/AuthProvider';
import type { ApiErrorBody, DashboardResponse, HomeResponse } from '../types/api.types';

const session = { token: 'test-token', username: 'candidate-slighsmile' };

const homeFixture: HomeResponse = {
  title: 'Meet Aria, your AI assistant',
  tagline: 'Ask questions, get answers fast, any time of day.',
  features: [
    {
      id: 'f1',
      title: 'Instant answers',
      description: 'Get a reply in seconds, not hours.',
      icon: 'bolt',
    },
    {
      id: 'f2',
      title: 'Private by design',
      description: 'Your conversations stay yours.',
      icon: 'lock',
    },
  ],
  stats: [
    { label: 'Happy users', value: '12,400+' },
    { label: 'Avg. response time', value: '1.8s' },
  ],
  announcements: [{ id: 'a1', title: 'Streaming replies are now live', date: '2026-12-01' }],
};

const dashboardFixture: DashboardResponse = {
  user: {
    username: 'candidate-slighsmile',
    displayName: 'Slighsmile',
    email: 'candidate-slighsmile@example.com',
    role: 'Member',
  },
  stats: [
    { label: 'Messages sent', value: 12 },
    { label: 'Bot replies', value: 3 },
  ],
  recentActivity: [
    {
      id: 'r1',
      type: 'login',
      description: 'Signed in',
      timestamp: '2026-12-16T12:44:49.541Z',
    },
  ],
};

const serverError: ApiErrorBody = {
  status: 500,
  error: 'Internal Server Error',
  message: 'Simulated server error, please retry',
  timestamp: '2026-12-16T12:46:04.810Z',
};

let mock: MockAdapter;

function renderAt(entry: string, options: { strict?: boolean } = {}) {
  const tree = (
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
  return render(options.strict ? <StrictMode>{tree}</StrictMode> : tree);
}

beforeEach(() => {
  localStorage.clear();
  resetUnauthorizedGuardForTests();
  mock = new MockAdapter(client);
});

afterEach(() => {
  cleanup();
  mock.restore();
  localStorage.clear();
});

describe('public home page', () => {
  it('renders features, stats, announcements and a Log in CTA from /api/public/home', async () => {
    mock.onGet('/api/public/home').reply(200, homeFixture);
    renderAt('/');

    expect(screen.getByRole('status')).toHaveTextContent('Loading home page content…');
    expect(await screen.findByRole('heading', { name: homeFixture.title })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Instant answers' })).toBeInTheDocument();
    expect(screen.getByText('12,400+')).toBeInTheDocument();
    expect(screen.getByText('Streaming replies are now live')).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }),
    ).toBeInTheDocument();
  });

  it('shows an error with a Retry button, then recovers on retry', async () => {
    const user = userEvent.setup();
    mock
      .onGet('/api/public/home')
      .replyOnce(500, serverError)
      .onGet('/api/public/home')
      .replyOnce(200, homeFixture);
    renderAt('/');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Simulated server error, please retry',
    );
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { name: homeFixture.title })).toBeInTheDocument();
  });

  it('renders empty states instead of blank sections when lists are empty', async () => {
    mock.onGet('/api/public/home').reply(200, {
      ...homeFixture,
      features: [],
      stats: [],
      announcements: [],
    } satisfies HomeResponse);
    renderAt('/');

    expect(await screen.findByText('No features to show yet')).toBeInTheDocument();
    expect(screen.getByText('No stats available yet')).toBeInTheDocument();
    expect(screen.getByText('No announcements right now')).toBeInTheDocument();
  });

  it('does not show a cancelled request as an error under StrictMode double-mounting', async () => {
    mock.onGet('/api/public/home').reply(200, homeFixture);
    renderAt('/', { strict: true });

    expect(await screen.findByRole('heading', { name: homeFixture.title })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('protected dashboard', () => {
  it('renders user, stats and recent activity from /api/dashboard', async () => {
    writeStoredSession(session);
    mock.onGet('/api/dashboard').reply(200, dashboardFixture);
    renderAt('/dashboard');

    expect(
      await screen.findByRole('heading', { name: 'Welcome back, Slighsmile' }),
    ).toBeInTheDocument();
    expect(screen.getByText('@candidate-slighsmile')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Signed in')).toBeInTheDocument();
    expect(screen.getByText('Member')).toBeInTheDocument();
  });

  it('shows a retryable error when /api/dashboard fails, then recovers', async () => {
    const user = userEvent.setup();
    writeStoredSession(session);
    mock
      .onGet('/api/dashboard')
      .replyOnce(500, serverError)
      .onGet('/api/dashboard')
      .replyOnce(200, dashboardFixture);
    renderAt('/dashboard');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Simulated server error, please retry',
    );
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('heading', { name: 'Welcome back, Slighsmile' }),
    ).toBeInTheDocument();
  });
});
