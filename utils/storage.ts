import type { Preferences, SavedSession } from '../types';

/**
 * Thin wrapper around chrome.storage.local that falls back to localStorage when running
 * outside the extension (e.g. the playground dev harness).
 */
const hasChromeStorage = () =>
  typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local && !!chrome.runtime?.id;

async function get<T>(key: string): Promise<T | null> {
  try {
    if (hasChromeStorage()) {
      const res = await chrome.storage.local.get(key);
      return (res[key] as T | undefined) ?? null;
    }
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function set(key: string, value: unknown): Promise<void> {
  try {
    if (hasChromeStorage()) await chrome.storage.local.set({ [key]: value });
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable or quota exceeded: persistence is best effort */
  }
}

async function remove(key: string): Promise<void> {
  try {
    if (hasChromeStorage()) await chrome.storage.local.remove(key);
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

const PREFS_KEY = 'localform:prefs';
const sessionKey = (url: string) => {
  const u = new URL(url);
  return `localform:session:${u.origin}${u.pathname}`;
};

export const DEFAULT_PREFS: Preferences = { toolbarOffset: null, theme: 'dark' };

export async function loadPrefs(): Promise<Preferences> {
  return { ...DEFAULT_PREFS, ...((await get<Partial<Preferences>>(PREFS_KEY)) ?? {}) };
}

export async function savePrefs(prefs: Preferences): Promise<void> {
  await set(PREFS_KEY, prefs);
}

export async function loadSession(url: string): Promise<SavedSession | null> {
  return get<SavedSession>(sessionKey(url));
}

export async function saveSession(session: SavedSession): Promise<void> {
  if (session.changes.length === 0) await remove(sessionKey(session.url));
  else await set(sessionKey(session.url), session);
}

export async function clearSession(url: string): Promise<void> {
  await remove(sessionKey(url));
}
