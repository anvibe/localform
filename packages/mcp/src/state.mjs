// Shared state for the Localform bridge: pending changes per page, stored in a JSON file
// so the HTTP receiver and any number of MCP servers can share it. No dependencies.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const VERSION = '0.1.0';
export const PORT = Number(process.env.LOCALFORM_PORT || 7457);
export const HOME = process.env.LOCALFORM_HOME || join(homedir(), '.localform');
export const FILE = join(HOME, 'changes.json');

export const log = (...args) => console.error('[localform]', ...args);

export function readState() {
  try {
    const s = JSON.parse(readFileSync(FILE, 'utf8'));
    if (s && typeof s.pages === 'object') return s;
  } catch {
    /* missing or corrupt: start fresh */
  }
  return { pages: {} };
}

export function writeState(state) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  const tmp = `${FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(state, null, 2), { mode: 0o600 });
  renameSync(tmp, FILE);
}

export function pageKey(url) {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}`;
  } catch {
    return null;
  }
}

export function isLocalUrl(url) {
  try {
    const h = new URL(url).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '[::1]' || h.endsWith('.localhost');
  } catch {
    return false;
  }
}

export async function ping(port = PORT) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(800) });
    const body = await res.json();
    return body?.name === 'localform-bridge' ? body : null;
  } catch {
    return null;
  }
}
