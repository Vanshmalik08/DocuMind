// Small wrapper around localStorage so the rest of the app never touches it
// directly. Storage can throw (private windows, blocked site data), so every
// call is wrapped and an in-memory copy keeps the session alive for the tab.

const KEY = "documind.session";

export type StoredSession = { token: string; expiresAt: string; user: { id: string; fullName: string; email: string } };

let memory: StoredSession | null = null;

export function readSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredSession;
      if (parsed && typeof parsed.token === "string" && typeof parsed.expiresAt === "string" && parsed.user) {
        memory = parsed;
        return parsed;
      }
    }
  } catch {
    // fall through to the in-memory copy
  }
  return memory;
}

export function writeSession(session: StoredSession): void {
  memory = session;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // storage unavailable: the in-memory copy still works for this tab
  }
}

export function clearSession(): void {
  memory = null;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // nothing to clean up
  }
}

export function getToken(): string | null {
  return memory?.token ?? readSession()?.token ?? null;
}
