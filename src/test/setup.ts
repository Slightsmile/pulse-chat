import '@testing-library/jest-dom/vitest';
import { beforeEach, vi } from 'vitest';
import { clearStoredSession } from '../api/tokenStore';

beforeEach(() => {
  vi.restoreAllMocks();
  clearStoredSession();
});
