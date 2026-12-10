import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getMe,
  login as loginRequest,
  register as registerRequest,
  type LoginInput,
  type RegisterInput,
} from '../api/auth';
import { AUTH_TOKEN_KEY } from '../api/client';
import type { AuthResult, AuthUser } from '../types';
import { AuthContext } from './auth-context';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(AUTH_TOKEN_KEY),
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const saveAuth = useCallback((result: AuthResult) => {
    localStorage.setItem(AUTH_TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);
    setLoading(false);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  const login = useCallback(
    async (input: LoginInput) => saveAuth(await loginRequest(input)),
    [saveAuth],
  );

  const register = useCallback(
    async (input: RegisterInput) => saveAuth(await registerRequest(input)),
    [saveAuth],
  );

  useEffect(() => {
    const handleAuthExpired = () => {
      setToken(null);
      setUser(null);
      setLoading(false);
    };

    window.addEventListener('slotsync:auth-expired', handleAuthExpired);
    return () =>
      window.removeEventListener('slotsync:auth-expired', handleAuthExpired);
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setUser(null);
      return;
    }

    let active = true;
    setLoading(true);
    getMe()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, logout]);

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
