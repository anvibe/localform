import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { isLocalUrl } from '../utils/matches';

const CONTENT_SCRIPT = '/content-scripts/content.js';
/** Local Localform bridge (localform-mcp, packages/mcp). Covered by the http://127.0.0.1/* host permission. */
const BRIDGE = 'http://127.0.0.1:7457';

async function bridgeFetch(path: string, init?: RequestInit): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`${BRIDGE}${path}`, { ...init, signal: AbortSignal.timeout(1500) });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function setBadge(tabId: number, active: boolean): Promise<void> {
  await browser.action.setBadgeText({ tabId, text: active ? 'ON' : '' });
  if (active) {
    await browser.action.setBadgeBackgroundColor({ tabId, color: '#8B5CF6' });
    await browser.action.setBadgeTextColor?.({ tabId, color: '#FFFFFF' });
  }
}

async function ping(tabId: number): Promise<boolean> {
  try {
    const res = (await browser.tabs.sendMessage(tabId, { type: 'localform:ping' })) as { ok?: boolean } | undefined;
    return !!res?.ok;
  } catch {
    return false;
  }
}

/** Injects the editor into the tab if needed, then toggles editing mode. */
export async function toggleTab(tabId: number, url: string | undefined): Promise<boolean | null> {
  if (!isLocalUrl(url)) return null;
  if (!(await ping(tabId))) {
    await browser.scripting.executeScript({ target: { tabId }, files: [CONTENT_SCRIPT] });
  }
  const res = (await browser.tabs.sendMessage(tabId, { type: 'localform:toggle' })) as { active?: boolean } | undefined;
  const active = !!res?.active;
  await setBadge(tabId, active);
  return active;
}

async function updateAvailability(tabId: number, url: string | undefined): Promise<void> {
  try {
    if (isLocalUrl(url)) await browser.action.enable(tabId);
    else await browser.action.disable(tabId);
  } catch {
    /* tab closed */
  }
}

export default defineBackground(() => {
  const toggleActive = async (tab?: { id?: number; url?: string }) => {
    if (tab?.id === undefined) return;
    try {
      await toggleTab(tab.id, tab.url);
    } catch (err) {
      console.warn('[Localform] Could not toggle editing on this tab:', err);
    }
  };

  browser.action.onClicked.addListener((tab) => void toggleActive(tab));

  browser.commands.onCommand.addListener(async (command) => {
    if (command !== 'toggle-editor') return;
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    await toggleActive(tab);
  });

  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    const msg = message as { type?: string; active?: boolean; payload?: unknown; url?: string };
    if (msg?.type === 'localform:state' && sender.tab?.id !== undefined) void setBadge(sender.tab.id, !!msg.active);
    // Relay to the local bridge so Claude Code can read the changes (content scripts cannot reach it directly).
    if (msg?.type === 'localform:bridge-sync') {
      void bridgeFetch('/changes', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(msg.payload),
      }).then((r) => sendResponse({ connected: !!r?.ok }));
      return true;
    }
    if (msg?.type === 'localform:bridge-status') {
      void bridgeFetch(`/status?url=${encodeURIComponent(msg.url ?? '')}`).then((r) =>
        sendResponse(r ? { connected: true, status: r.status } : { connected: false }),
      );
      return true;
    }
    return false;
  });

  // Grey the icon out on non-localhost tabs (URLs are only visible for hosts we may access).
  browser.tabs.onUpdated.addListener((tabId, info, tab) => {
    if (info.status === 'loading') void setBadge(tabId, false);
    if (info.url !== undefined || info.status === 'loading') void updateAvailability(tabId, tab.url);
  });
  browser.tabs.onActivated.addListener(async ({ tabId }) => {
    const tab = await browser.tabs.get(tabId).catch(() => undefined);
    void updateAvailability(tabId, tab?.url);
  });
  void browser.tabs.query({}).then((tabs) => tabs.forEach((t) => t.id !== undefined && void updateAvailability(t.id, t.url)));

  // Exposed for automated tests (Playwright drives the service worker directly).
  (globalThis as unknown as { localformToggle: typeof toggleTab }).localformToggle = toggleTab;
});
