import { createContext } from 'react';
import type { LoginRequest, StoredSession } from '../types/api.types';

export interface AuthContextValue {
  session: StoredSession | null;
  token: string | null;
  username: string | null;
  isAuthenticated: boolean;
  /** True after a protected request returned 401 and the user was sent to /login. */
  sessionExpired: boolean;
  /** Calls POST /api/auth/login, persists the token and updates context. Throws ApiError on failure. */
  login: (credentials: LoginRequest) => Promise<void>;
  /** Clears the stored token and context state. Navigation is the caller's responsibility. */
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
