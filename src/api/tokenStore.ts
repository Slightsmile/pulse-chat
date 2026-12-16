import type { StoredSession } from '../types/api.types';

export const AUTH_STORAGE_KEY = 'pulse-chat.auth';

function hasLocalStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function isStoredSession(value: unknown): value is StoredSession {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record['token'] === 'string' &&
    record['token'].length > 0 &&
    typeof record['username'] === 'string'
  );
}

/** Reads the persisted session; returns `null` when missing, corrupt or unavailable. */
export function readStoredSession(): StoredSession | null {
  if (!hasLocalStorage()) {
    return null;
  }
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isStoredSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredSession): void {
  if (!hasLocalStorage()) {
    return;
  }
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be full or blocked (private mode); the in-memory session still works.
  }
}

export function clearStoredSession(): void {
  if (!hasLocalStorage()) {
    return;
  }
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Nothing else to do — the session is cleared in memory by the caller.
  }
}

export function getStoredToken(): string | null {
  return readStoredSession()?.token ?? null;
}
