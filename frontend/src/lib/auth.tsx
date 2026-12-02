"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import {
  clearStoredSession,
  readStoredSession,
  SESSION_EXPIRED_EVENT,
  SESSION_UPDATED_EVENT,
  saveSession,
} from "@/lib/auth-storage";
import type { LoginInput, RegisterInput, User } from "@/lib/types";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Defer browser-storage hydration until after mount so the server and client
    // initial render both use the neutral loading state.
    queueMicrotask(() => {
      if (cancelled) return;
      const stored = readStoredSession();

      if (!stored) {
        setStatus("unauthenticated");
        setUser(null);
        return;
      }

      setStatus("authenticated");
      setUser(stored.user);

      const accessAtStart = stored.access;
      void api.getCurrentUser().then((currentUser) => {
        if (cancelled || readStoredSession()?.access !== accessAtStart) return;
        const current = readStoredSession();
        if (!current) return;
        saveSession({ ...current, user: currentUser });
        setUser(currentUser);
      }).catch(() => {
        // A failed refresh clears the session and emits SESSION_EXPIRED_EVENT.
        // Network failures keep the persisted session so the user can retry.
      });
    });

    function handleSessionUpdated() {
      const current = readStoredSession();
      setUser(current?.user ?? null);
      setStatus(current ? "authenticated" : "unauthenticated");
    }

    function handleSessionExpired() {
      setUser(null);
      setStatus("unauthenticated");
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === null || event.key.includes("nourish.auth.session")) {
        handleSessionUpdated();
      }
    }

    window.addEventListener(SESSION_UPDATED_EVENT, handleSessionUpdated);
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    window.addEventListener("storage", handleStorage);

    return () => {
      cancelled = true;
      window.removeEventListener(SESSION_UPDATED_EVENT, handleSessionUpdated);
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const session = await api.login(input);
    saveSession(session);
    setUser(session.user);
    setStatus("authenticated");
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const session = await api.register(input);
    saveSession(session);
    setUser(session.user);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(() => {
    clearStoredSession(false);
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const refreshUser = useCallback(async () => {
    const currentUser = await api.getCurrentUser();
    const current = readStoredSession();
    if (current) saveSession({ ...current, user: currentUser });
    setUser(currentUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, refreshUser }),
    [status, user, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
