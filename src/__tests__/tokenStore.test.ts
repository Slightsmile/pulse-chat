import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as TokenStore from '../api/tokenStore';

const session = { token: 'saved-token', username: 'candidate-slighsmile' };
const freshSession = { ...session, token: 'fresh-token' };
let store: typeof TokenStore;

beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  store = await import('../api/tokenStore');
});

describe('session hydration', () => {
  it('hydrates a valid persisted session once', () => {
    localStorage.setItem(store.AUTH_STORAGE_KEY, JSON.stringify(session));
    const getItem = vi.spyOn(Storage.prototype, 'getItem');

    expect(store.readStoredSession()).toEqual(session);
    localStorage.setItem(store.AUTH_STORAGE_KEY, JSON.stringify(freshSession));

    expect(store.getStoredToken()).toBe(session.token);
    expect(getItem).toHaveBeenCalledExactlyOnceWith(store.AUTH_STORAGE_KEY);
  });

  it('does not hydrate again after initially finding no session', () => {
    expect(store.readStoredSession()).toBeNull();
    localStorage.setItem(store.AUTH_STORAGE_KEY, JSON.stringify(session));

    expect(store.getStoredToken()).toBeNull();
  });

  it.each([
    'invalid json',
    'null',
    '[]',
    '{}',
    '{"token":"","username":"user"}',
    '{"token":123,"username":"user"}',
    '{"token":"token"}',
    '{"token":"token","username":123}',
  ])('ignores corrupt or invalid persisted data: %s', (raw) => {
    localStorage.setItem(store.AUTH_STORAGE_KEY, raw);

    expect(store.readStoredSession()).toBeNull();
    expect(store.getStoredToken()).toBeNull();
  });

  it('hydrates persisted writes again after a module reload', async () => {
    store.writeStoredSession(session);
    vi.resetModules();
    const reloadedStore = await import('../api/tokenStore');
    const getItem = vi.spyOn(Storage.prototype, 'getItem');

    expect(reloadedStore.readStoredSession()).toEqual(session);
    expect(getItem).toHaveBeenCalledExactlyOnceWith(store.AUTH_STORAGE_KEY);

    reloadedStore.clearStoredSession();
    vi.resetModules();
    expect((await import('../api/tokenStore')).readStoredSession()).toBeNull();
  });
});

describe('storage failures', () => {
  it('stays logged out after getItem fails, even if storage later recovers', () => {
    localStorage.setItem(store.AUTH_STORAGE_KEY, JSON.stringify(session));
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });

    expect(store.readStoredSession()).toBeNull();
    expect(store.getStoredToken()).toBeNull();
    expect(getItem).toHaveBeenCalledTimes(1);
    getItem.mockRestore();

    expect(store.readStoredSession()).toBeNull();
    store.writeStoredSession(freshSession);
    expect(store.getStoredToken()).toBe(freshSession.token);
  });

  it('supports reading, writing and clearing when the localStorage getter throws', () => {
    localStorage.setItem(store.AUTH_STORAGE_KEY, JSON.stringify(session));
    const getter = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });

    expect(store.readStoredSession()).toBeNull();
    store.writeStoredSession(freshSession);
    expect(store.readStoredSession()).toEqual(freshSession);
    expect(store.getStoredToken()).toBe(freshSession.token);
    store.clearStoredSession();
    expect(store.getStoredToken()).toBeNull();
    getter.mockRestore();

    expect(localStorage.getItem(store.AUTH_STORAGE_KEY)).toBe(JSON.stringify(session));
    expect(store.readStoredSession()).toBeNull();
  });

  it('updates memory before a failed write and never falls back to the stale token', () => {
    localStorage.setItem(store.AUTH_STORAGE_KEY, JSON.stringify(session));
    let sessionDuringWrite: unknown;
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      sessionDuringWrite = store.readStoredSession();
      throw new DOMException('Storage full', 'QuotaExceededError');
    });

    store.writeStoredSession(freshSession);
    expect(sessionDuringWrite).toEqual(freshSession);
    expect(setItem).toHaveBeenCalledTimes(1);
    setItem.mockRestore();

    expect(localStorage.getItem(store.AUTH_STORAGE_KEY)).toBe(JSON.stringify(session));
    expect(store.readStoredSession()).toEqual(freshSession);
    expect(store.getStoredToken()).toBe(freshSession.token);
  });

  it('clears memory before a failed removal and never restores the stale token', () => {
    localStorage.setItem(store.AUTH_STORAGE_KEY, JSON.stringify(session));
    let sessionDuringRemoval: unknown;
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      sessionDuringRemoval = store.readStoredSession();
      throw new DOMException('Storage blocked', 'SecurityError');
    });

    store.clearStoredSession();
    expect(sessionDuringRemoval).toBeNull();
    expect(removeItem).toHaveBeenCalledTimes(1);
    removeItem.mockRestore();

    expect(localStorage.getItem(store.AUTH_STORAGE_KEY)).toBe(JSON.stringify(session));
    expect(store.readStoredSession()).toBeNull();
    expect(store.getStoredToken()).toBeNull();
  });

  it('keeps a written session when later storage reads fail', () => {
    store.writeStoredSession(session);
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError');
    });

    expect(store.readStoredSession()).toEqual(session);
    expect(store.getStoredToken()).toBe(session.token);
    expect(getItem).not.toHaveBeenCalled();
  });
});
