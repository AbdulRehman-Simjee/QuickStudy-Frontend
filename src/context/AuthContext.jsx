import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { authService } from '../services/authService.js';
import { TOKEN_KEY } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getStoredUser());
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    setToken(stored);
    setUser(authService.getStoredUser());

    if (!stored) return undefined;

    const ctrl = new AbortController();
    authService
      .getProfile({ signal: ctrl.signal })
      .then((profile) => {
        setUser(profile);
        authService.persistSession(stored, profile);
      })
      .catch(() => {
        /* 401 handled in api interceptor; other errors keep cached user */
      });

    return () => ctrl.abort();
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await authService.login(email, password);
    const accessToken = data.access_token ?? data.token;
    const nextUser = data.user ?? { email };
    if (!accessToken) {
      throw new Error('Invalid login response: missing token');
    }
    localStorage.setItem(TOKEN_KEY, accessToken);
    setToken(accessToken);
    setUser(nextUser);
    authService.persistSession(accessToken, nextUser);
    return data;
  }, []);

  const signup = useCallback(async (payload) => {
    const data = await authService.signup(payload);
    const accessToken = data.access_token ?? data.token;
    if (accessToken) {
      const nextUser =
        data.user ?? { email: payload.email, full_name: payload.full_name, role: payload.role };
      localStorage.setItem(TOKEN_KEY, accessToken);
      setToken(accessToken);
      setUser(nextUser);
      authService.persistSession(accessToken, nextUser);
    }
    return data;
  }, []);

  const logout = useCallback(() => {
    authService.clearSession();
    setUser(null);
    setToken(null);
  }, []);

  const updateLocalUser = useCallback((partial) => {
    setUser((prev) => {
      const base = prev && typeof prev === 'object' ? prev : {};
      const next = { ...base, ...partial };
      const t = localStorage.getItem(TOKEN_KEY);
      if (t) authService.persistSession(t, next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token),
      login,
      signup,
      logout,
      updateLocalUser,
    }),
    [user, token, login, signup, logout, updateLocalUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
