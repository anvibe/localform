import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { chromium, expect, test, type BrowserContext, type Page, type Worker } from '@playwright/test';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * Full loop: the extension syncs changes to the bridge, an MCP client (standing in for
 * Claude Code) reads them, marks them applied, and the extension offers to clear the preview.
 */
const ROOT = resolve(import.meta.dirname, '../..');
const EXTENSION = join(ROOT, 'dist/chrome-mv3');
const URL = 'http://localhost:5173/';
const PORT = '7457';

let home: string;
let client: Client;
let context: BrowserContext;
let worker: Worker;
let page: Page;

const text = (r: unknown) => ((r as { content: { text: string }[] }).content[0]?.text ?? '');
const fontSize = () => page.locator('h1.hero-title').evaluate((el) => getComputedStyle(el).fontSize);

test.beforeAll(async () => {
  test.skip(!existsSync(EXTENSION), 'Build the extension first (npm run build).');
  home = mkdtempSync(join(tmpdir(), 'localform-'));
  client = new Client({ name: 'e2e', version: '1.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(ROOT, 'packages/mcp/bin/localform-mcp.mjs')],
      env: { ...process.env, LOCALFORM_HOME: home, LOCALFORM_PORT: PORT } as Record<string, string>,
      stderr: 'ignore',
    }),
  );
  await expect.poll(async () => (await fetch(`http://127.0.0.1:${PORT}/health`).catch(() => null))?.ok ?? false).toBe(true);

  context = await chromium.launchPersistentContext('', {
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' }),
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  page = await context.newPage();
  await page.goto(URL);
});

test.afterAll(async () => {
  await context?.close();
  await client?.close();
  if (home) rmSync(home, { recursive: true, force: true });
});

test('lists the tools', async () => {
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(['localform_get_changes', 'localform_list_pages', 'localform_mark_applied']);
});

test('rejects requests from web pages', async () => {
  const res = await fetch(`http://127.0.0.1:${PORT}/changes`, {
    method: 'POST',
    headers: { origin: 'http://localhost:5173', 'content-type': 'application/json' },
    body: JSON.stringify({ url: URL, changeCount: 1 }),
  });
  expect(res.status).toBe(403);
});

test('changes made in the browser reach Claude Code and can be marked applied', async () => {
  expect(text(await client.callTool({ name: 'localform_get_changes', arguments: {} }))).toContain('No pending Localform changes');

  await worker.evaluate(async (url) => {
    const [tab] = await chrome.tabs.query({ url: `${url}*` });
    await (globalThis as unknown as { localformToggle: (id: number, url?: string) => Promise<unknown> }).localformToggle(tab!.id!, tab!.url);
  }, URL);
  await page.locator('h1.hero-title').click();
  const input = page.getByTitle('Font size').locator('input');
  await input.fill('56');
  await input.press('Enter');

  await expect
    .poll(async () => text(await client.callTool({ name: 'localform_get_changes', arguments: { url: URL } })), { timeout: 5000 })
    .toContain('Font size: 72px → 56px');
  expect(text(await client.callTool({ name: 'localform_list_pages', arguments: {} }))).toContain('pending · 1 change(s)');

  // The export menu shows the connection.
  await page.getByRole('toolbar', { name: 'Localform' }).getByRole('button', { name: /Export changes/ }).click();
  await expect(page.getByText('Synced to your AI agent', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  expect(text(await client.callTool({ name: 'localform_mark_applied', arguments: { url: URL } }))).toContain('Marked as applied');
  await expect(page.getByText('Your AI agent applied these changes to your code.')).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Clear preview' }).click();
  await expect.poll(fontSize).toBe('72px');

  // Clearing the preview removes the page from the bridge.
  await expect
    .poll(async () => text(await client.callTool({ name: 'localform_list_pages', arguments: {} })), { timeout: 5000 })
    .toContain('No Localform changes recorded');
});
