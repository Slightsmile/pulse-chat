const DRAFT_KEY = 'pulse-chat.pending-draft';

function hasSessionStorage(): boolean {
  try {
    return typeof sessionStorage !== 'undefined';
  } catch {
    return false;
  }
}

/**
 * Saves a message that failed because the session expired (the 5th-request 401), so the
 * text is not lost when the app redirects to /login and remounts the chat afterwards.
 */
export function savePendingDraft(text: string): void {
  if (!hasSessionStorage() || !text) {
    return;
  }
  try {
    sessionStorage.setItem(DRAFT_KEY, text);
  } catch {
    // Storage unavailable — the draft simply isn't restored.
  }
}

/** Reads and clears the saved draft. */
export function takePendingDraft(): string {
  if (!hasSessionStorage()) {
    return '';
  }
  try {
    const value = sessionStorage.getItem(DRAFT_KEY);
    sessionStorage.removeItem(DRAFT_KEY);
    return value ?? '';
  } catch {
    return '';
  }
}
