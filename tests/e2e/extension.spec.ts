import { chromium, expect, test, type BrowserContext, type Page, type Worker } from '@playwright/test';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Loads the built extension (dist/chrome-mv3) into Chromium and drives the real
 * playground page. Run `npm run build` first. Set CHROME_PATH to use a specific
 * Chromium/Chrome for Testing binary.
 */
const EXTENSION = resolve(import.meta.dirname, '../../dist/chrome-mv3');
const URL = 'http://localhost:5173/';

let context: BrowserContext;
let worker: Worker;
let page: Page;

async function toggle(): Promise<boolean | null> {
  return worker.evaluate(async (url) => {
    const [tab] = await chrome.tabs.query({ url: `${url}*` });
    const fn = (globalThis as unknown as { localformToggle: (id: number, url?: string) => Promise<boolean | null> }).localformToggle;
    return fn(tab!.id!, tab!.url);
  }, URL);
}

const h1 = () => page.locator('h1.hero-title');
const fontSize = () => h1().evaluate((el) => getComputedStyle(el).fontSize);
const toolbar = () => page.getByRole('toolbar', { name: 'Localform' });

test.beforeAll(async () => {
  test.skip(!existsSync(EXTENSION), 'Build the extension first (npm run build).');
  context = await chromium.launchPersistentContext('', {
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' }),
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
    viewport: { width: 1280, height: 860 },
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  page = await context.newPage();
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
});

test.afterAll(async () => {
  await context?.close();
});

test('the extension does nothing until activated', async () => {
  await expect(page.locator('localform-root')).toHaveCount(0);
});

test('activates, inspects and selects without triggering the page', async () => {
  const stylesBefore = await page.locator('style, link[rel=stylesheet]').count();
  expect(await toggle()).toBe(true);
  await expect(toolbar()).toBeVisible();
  // Editor CSS lives in the shadow root only.
  expect(await page.locator('head style, head link[rel=stylesheet]').count()).toBeLessThanOrEqual(stylesBefore);

  await h1().hover();
  await expect(page.getByText(/^H1\.hero-title · \d+ × \d+$/)).toBeVisible();

  // Clicking a link selects it instead of navigating.
  await page.getByTestId('hero-cta').click();
  expect(new globalThis.URL(page.url()).hash).toBe('');
  await expect(page.getByRole('dialog', { name: 'Button properties' })).toBeVisible();

  await h1().click();
  await expect(page.getByRole('dialog', { name: 'Text properties' })).toBeVisible();
});

test('edits typography with immediate feedback', async () => {
  const input = page.getByTitle('Font size').locator('input');
  await input.fill('56');
  await input.press('Enter');
  expect(await fontSize()).toBe('56px');
  await expect(toolbar()).toContainText('1');
});

test('edits text inline and undoes/redoes', async () => {
  await h1().dblclick();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Design without limits');
  await page.keyboard.press('Enter');
  await expect(h1()).toHaveText('Design without limits');

  await page.keyboard.press('ControlOrMeta+z');
  await expect(h1()).toHaveText('Welcome to our studio');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(h1()).toHaveText('Design without limits');
  expect(await fontSize()).toBe('56px');
});

test('Alt lets clicks through to the page; normal clicks do not', async () => {
  const counter = page.getByTestId('counter-value');
  await page.getByTestId('counter-button').click();
  await expect(counter).toHaveText('0');
  await page.getByTestId('counter-button').click({ modifiers: ['Alt'] });
  await expect(counter).toHaveText('1');
});

test('copies an AI implementation prompt', async () => {
  await page.keyboard.press('Escape');
  await toolbar().getByRole('button', { name: 'Export changes' }).click();
  await page.getByText('Copy changes for AI').click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain(`Target page: ${URL}`);
  expect(text).toContain('Selector: `h1.hero-title`');
  expect(text).toContain('Font size: 72px → 56px');
  expect(text).toContain('Text: "Welcome to our studio" → "Design without limits"');
});

test('keeps changes after a React re-render', async () => {
  // The live clock re-renders every second; the heading keeps its overrides.
  await page.waitForTimeout(1200);
  expect(await fontSize()).toBe('56px');
});

test('deactivates cleanly and the page works normally', async () => {
  await toolbar().getByRole('button', { name: 'Exit editing' }).click();
  await expect(page.locator('localform-root')).toHaveCount(0);
  await page.getByTestId('counter-button').click();
  await expect(page.getByTestId('counter-value')).toHaveText('2');
  expect(await fontSize()).toBe('56px'); // changes are preserved
});

test('offers to restore the session after a reload', async () => {
  await page.reload();
  expect(await fontSize()).toBe('72px');
  expect(await toggle()).toBe(true);
  await page.getByRole('button', { name: 'Restore' }).click();
  await expect.poll(fontSize).toBe('56px');
  await expect(h1()).toHaveText('Design without limits');
  await toolbar().getByRole('button', { name: 'Exit editing' }).click();
});
