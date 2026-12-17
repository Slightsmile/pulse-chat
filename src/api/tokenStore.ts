import type { StoredSession } from '../types/api.types';

export const AUTH_STORAGE_KEY = 'pulse-chat.auth';

let memorySession: StoredSession | null | undefined;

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

/** Hydrates once from storage, then reads the authoritative in-memory session. */
export function readStoredSession(): StoredSession | null {
  if (memorySession === undefined) {
    memorySession = null;
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isStoredSession(parsed)) {
          memorySession = parsed;
        }
      }
    } catch {
      // Missing, blocked or corrupt storage leaves this page session logged out.
    }
  }
  return memorySession;
}

export function writeStoredSession(session: StoredSession): void {
  memorySession = session;
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be full or blocked (private mode); the in-memory session still works.
  }
}

export function clearStoredSession(): void {
  memorySession = null;
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // A stale persisted token must not restore the session on this page.
  }
}

export function getStoredToken(): string | null {
  return readStoredSession()?.token ?? null;
}
