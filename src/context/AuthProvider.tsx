import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { login as loginRequest } from '../api/auth.service';
import { setUnauthorizedHandler } from '../api/client';
import { clearStoredSession, readStoredSession, writeStoredSession } from '../api/tokenStore';
import type { LoginRequest, StoredSession } from '../types/api.types';
import { AuthContext, type AuthContextValue } from './auth.context';

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  // Lazy initializer: the persisted session is read synchronously on the very first render,
  // so ProtectedRoute never sees a transient "logged out" state on page refresh.
  const [session, setSession] = useState<StoredSession | null>(() => readStoredSession());
  const [sessionExpired, setSessionExpired] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const login = useCallback(async (credentials: LoginRequest): Promise<void> => {
    const response = await loginRequest(credentials);
    const nextSession: StoredSession = {
      token: response.token,
      username: credentials.username,
    };
    writeStoredSession(nextSession);
    setSession(nextSession);
    setSessionExpired(false);
  }, []);

  const logout = useCallback((): void => {
    clearStoredSession();
    setSession(null);
    setSessionExpired(false);
  }, []);

  // Global 401 handler registered by the Axios response interceptor: purge the session and
  // send the user to /login while remembering where they were and why they got there.
  useEffect(() => {
    return setUnauthorizedHandler(({ hadToken }) => {
      // Keep the reason in context as well as in router state: React Router v7 applies
      // navigate() in a transition, so ProtectedRoute's urgent <Navigate> can overwrite the
      // location state before the login screen renders. The context flag survives that race.
      setSessionExpired(hadToken);
      setSession(null);
      const current = locationRef.current;
      if (current.pathname === '/login') {
        return;
      }
      navigate('/login', {
        replace: true,
        state: {
          from: { pathname: current.pathname, search: current.search },
          ...(hadToken ? { reason: 'expired' as const } : {}),
        },
      });
    });
  }, [navigate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      token: session?.token ?? null,
      username: session?.username ?? null,
      isAuthenticated: session !== null,
      sessionExpired,
      login,
      logout,
    }),
    [session, sessionExpired, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
