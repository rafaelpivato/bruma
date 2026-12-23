import { test, expect, chromium, type BrowserContext } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

test('extension loads and persists sessions across panel reloads', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'bruma-test-'));
  let context: BrowserContext | undefined;
  try {
    const dist = resolve('dist');
    context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      executablePath: process.env.CHROMIUM_PATH,
      headless: true,
      args: ['--disable-extensions-except=' + dist, '--load-extension=' + dist],
    });
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const extensionId = new URL(worker.url()).host;
    const page = await context.newPage();
    await page.goto('chrome-extension://' + extensionId + '/sidepanel.html');
    await page.getByLabel('New session').fill('Diagnostic run');
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Session created');
    await page.reload();
    await expect(page.getByLabel('Active session')).toContainText('Diagnostic run');
    await expect(page.getByRole('button', { name: 'Capture current page' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Export ZIP' })).toBeDisabled();
  } finally {
    await context?.close();
    await rm(profile, { recursive: true, force: true });
  }
});

test('sanitized snapshot omits hidden data, interactive values and active markup', async ({ page }) => {
  const { captureVisiblePage } = await import('../../src/capture');
  await page.route('https://example.com/**', route => route.fulfill({ contentType: 'text/html', body:
    '<h1>Listing</h1><p>Visible evidence</p><div hidden>secret-hidden</div>' +
    '<input value="secret-input"><textarea>secret-textarea</textarea><span contenteditable>secret-editable</span>' +
    '<p style="display:none">secret-style</p><script>/*secret-script*/</script>' +
    '<a href="https://example.org/private?token=secret" onclick="alert(1)">Details</a>' }));
  await page.goto('https://example.com/jobs?token=secret#fragment');
  const captured = await page.evaluate(captureVisiblePage);
  expect(captured.url).toBe('https://example.com/jobs');
  expect(captured.text).toContain('Visible evidence');
  expect(captured.text).toContain('Details');
  expect(captured.html).not.toMatch(/secret|onclick|href=/);
  expect(captured.text).not.toContain('secret');
});
