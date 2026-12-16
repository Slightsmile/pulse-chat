/** State carried through router navigation when sending a user to /login. */
export interface LoginFromLocation {
  pathname: string;
  search: string;
}

export interface LoginRedirectState {
  from?: LoginFromLocation;
  reason?: 'expired';
}

/**
 * Safely reads `location.state` on the login page. Only same-origin absolute paths are
 * accepted for `from`, so a crafted state can never turn the login redirect into an open redirect.
 */
export function readLoginRedirectState(state: unknown): LoginRedirectState {
  if (typeof state !== 'object' || state === null) {
    return {};
  }
  const record = state as Record<string, unknown>;
  const result: LoginRedirectState = {};

  if (record['reason'] === 'expired') {
    result.reason = 'expired';
  }

  const from = record['from'];
  if (typeof from === 'object' && from !== null) {
    const fromRecord = from as Record<string, unknown>;
    const pathname = fromRecord['pathname'];
    const search = fromRecord['search'];
    if (typeof pathname === 'string' && pathname.startsWith('/') && !pathname.startsWith('//')) {
      result.from = { pathname, search: typeof search === 'string' ? search : '' };
    }
  }

  return result;
}

/** Builds the destination after a successful login, defaulting to the dashboard. */
export function resolvePostLoginPath(state: LoginRedirectState): string {
  const from = state.from;
  if (!from) {
    return '/dashboard';
  }
  return `${from.pathname}${from.search}`;
}
