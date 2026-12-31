import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { clearToken, getToken, setToken } from "../../shared/api/client";
import { authApi } from "./auth-api";
import type { AuthResponse, LoginInput, User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  loginByQr: (code: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // Only "loading" when there is a token to validate on mount.
  const [loading, setLoading] = useState(() => getToken() !== null);

  // Bootstrap: a stored token must still be valid. 401 -> drop it.
  useEffect(() => {
    if (!getToken()) return;
    authApi
      .me()
      .then(setUser)
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  function startSession({ token, user }: AuthResponse) {
    setToken(token);
    setUser(user);
  }

  async function login(input: LoginInput) {
    startSession(await authApi.login(input));
  }

  async function loginByQr(code: string) {
    startSession(await authApi.loginByQr(code));
  }

  function logout(): void {
    clearToken();
    setUser(null);
  }

  async function refreshUser(): Promise<void> {
    setUser(await authApi.me());
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, login, loginByQr, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
