/**
 * Talks to the local Localform bridge (localform-mcp, packages/mcp) through the background worker,
 * so Claude Code can read the changes over MCP without copy and paste.
 */
export interface BridgePayload {
  url: string;
  title: string;
  viewport: { width: number; height: number };
  changeCount: number;
  elementCount: number;
  prompt: string;
  json: unknown;
}

export interface BridgeStatus {
  connected: boolean;
  status?: 'pending' | 'applied' | 'none';
}

/** Only available inside the extension (not in the playground dev harness). */
export function bridgeAvailable(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.runtime?.id;
}

export async function syncToBridge(payload: BridgePayload): Promise<boolean> {
  if (!bridgeAvailable()) return false;
  try {
    const res = (await chrome.runtime.sendMessage({ type: 'localform:bridge-sync', payload })) as { connected?: boolean } | undefined;
    return !!res?.connected;
  } catch {
    return false;
  }
}

export async function bridgeStatus(url: string): Promise<BridgeStatus> {
  if (!bridgeAvailable()) return { connected: false };
  try {
    const res = (await chrome.runtime.sendMessage({ type: 'localform:bridge-status', url })) as BridgeStatus | undefined;
    return res ?? { connected: false };
  } catch {
    return { connected: false };
  }
}
