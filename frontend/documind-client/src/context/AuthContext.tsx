import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authService } from "../services/authService";
import { setUnauthorizedHandler } from "../services/api";
import { clearSession, readSession, writeSession, type StoredSession } from "../services/tokenStore";
import type { AuthResponse, LoginRequest, RegisterRequest, UserDto } from "../types";

// Where the token lives: this app keeps the JWT in localStorage so a refresh
// keeps you signed in. The tradeoff is that any script running on the page
// (for example through an XSS bug or a compromised dependency) can read it.
// An httpOnly, SameSite cookie set by the API is safer against that, at the
// cost of CSRF protection and a bit more server setup. For a learning project
// localStorage is fine; for production, consider moving to cookies.

type AuthContextValue = {
  user: UserDto | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (body: LoginRequest) => Promise<void>;
  register: (body: RegisterRequest) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const MAX_TIMEOUT_MS = 2 ** 31 - 1;

function loadInitialSession(): StoredSession | null {
  const stored = readSession();
  if (!stored) return null;
  const expires = Date.parse(stored.expiresAt);
  if (Number.isNaN(expires) || expires <= Date.now()) {
    clearSession();
    return null;
  }
  return stored;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(loadInitialSession);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  const startSession = useCallback((response: AuthResponse) => {
    const next: StoredSession = { token: response.token, expiresAt: response.expiresAt, user: response.user };
    writeSession(next);
    setSession(next);
  }, []);

  const login = useCallback(
    async (body: LoginRequest) => startSession(await authService.login(body)),
    [startSession],
  );

  const register = useCallback(
    async (body: RegisterRequest) => startSession(await authService.register(body)),
    [startSession],
  );

  // A 401 from any API call signs the user out.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Sign out automatically when the token expires.
  useEffect(() => {
    if (!session) return;
    const remaining = Date.parse(session.expiresAt) - Date.now();
    const timer = window.setTimeout(logout, Math.min(Math.max(remaining, 0), MAX_TIMEOUT_MS));
    return () => window.clearTimeout(timer);
  }, [session, logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: session !== null,
      login,
      register,
      logout,
    }),
    [session, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>.");
  return ctx;
}
