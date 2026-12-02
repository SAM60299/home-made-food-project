import type { AuthSession, User } from "@/lib/types";

const SESSION_STORAGE_KEY = "nourish.auth.session.v1";
export const SESSION_UPDATED_EVENT = "nourish:session-updated";
export const SESSION_EXPIRED_EVENT = "nourish:session-expired";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUser(value: unknown): value is User {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "number" &&
    typeof value.username === "string" &&
    typeof value.email === "string" &&
    typeof value.first_name === "string" &&
    typeof value.last_name === "string"
  );
}

function isSession(value: unknown): value is AuthSession {
  if (!isRecord(value)) return false;
  return (
    isUser(value.user) &&
    typeof value.access === "string" &&
    value.access.length > 0 &&
    typeof value.refresh === "string" &&
    value.refresh.length > 0
  );
}

export function readStoredSession(): AuthSession | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    window.dispatchEvent(new Event(SESSION_UPDATED_EVENT));
  } catch {
    // The UI remains usable in memory when browser storage is unavailable.
  }
}

export function updateStoredAccess(access: string): AuthSession | null {
  const current = readStoredSession();
  if (!current) return null;

  const updated: AuthSession = { ...current, access };
  saveSession(updated);
  return updated;
}

export function clearStoredSession(notify = true): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage failures; in-memory auth state is still cleared by the provider.
  }

  if (notify) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
}
