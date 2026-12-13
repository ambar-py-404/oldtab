import { expect, test } from '../production-fixture.mjs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(new URL('../../../packages/cli/dist/index.js', import.meta.url));
const adapters = import.meta.resolve('@oldtab/fixtures');
const note = '北口へ 🪴 — ring twice';

test('shows a 200 clobber and a repaired replay with identical CLI and browser bytes', async ({ page }) => {
  const start = Date.now();
  await page.goto('./#/lab');
  await page.getByRole('textbox', { name: 'Delivery instruction' }).fill(note);
  await page.getByRole('button', { name: 'Save instruction' }).click();
  await expect(page.getByRole('status')).toContainText('saved');
  await page.getByRole('textbox', { name: 'Delivery instruction' }).fill('Unsaved modern draft');
  await page.getByRole('button', { name: 'Save from Yesterday’s Tab' }).click();
  await expect(page.getByRole('status')).toContainText('200 OK');
  await expect(page.locator('del').filter({ hasText: note })).toBeVisible();
  expect(Date.now() - start).toBeLessThan(15_000);
  await page.getByText('Inspect request and storage', { exact: true }).click();
  await expect(page.getByLabel('Request payload')).toContainText('"recipient": "Bea"');
  await expect(page.getByLabel('Request payload')).not.toContainText('deliveryInstructions');
  await expect(page.getByLabel('Before storage')).toContainText(note);
  await expect(page.getByLabel('After storage')).not.toContainText('deliveryInstructions');

  const dir = mkdtempSync(join(tmpdir(), 'old tab parity '));
  const pathname = join(dir, 'custom order.json');
  try {
    writeFileSync(pathname, JSON.stringify({
      domain: 'Order', cases: [{
        id: 'Order-custom-omit', clientVersion: 'v1', serverVersion: 'v2', expectedStatus: 200,
        seed: { recipient: 'Ada', deliveryInstructions: note },
        edit: [{ op: 'set', path: '/recipient', value: 'Bea' }],
      }], exclusions: [],
    }));
    for (const policy of ['baseline', 'repaired']) {
      if (policy === 'repaired') {
        await page.getByRole('button', { name: 'Replay with Repair' }).click();
        await expect(page.getByRole('status')).toContainText('Delivery instruction preserved');
        await expect(page.getByLabel('Before storage')).toContainText(note);
        await expect(page.getByLabel('After storage')).toContainText(note);
      }
      await page.getByRole('link', { name: 'Evidence Vault' }).click();
      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('link', { name: 'Download canonical report' }).click();
      const browserBytes = readFileSync(await (await downloadPromise).path());
      const adapter = fileURLToPath(new URL(policy + '.js', adapters));
      let cliBytes;
      try {
        cliBytes = execFileSync(process.execPath, [entry, 'replay', '--adapter', adapter, '--contract', pathname, '--case', 'Order-custom-omit', '--format', 'json']);
      } catch (error) {
        expect(error.status).toBe(1);
        cliBytes = error.stdout;
      }

      expect(browserBytes.equals(cliBytes)).toBe(true);
      await expect(page.getByLabel('Browser digest')).toHaveText(createHash('sha256').update(browserBytes).digest('hex'));
      if (policy === 'baseline') await page.getByRole('link', { name: 'Live Skew Lab' }).click();
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('keyboard navigation and refresh reach all four hash routes', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
    await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => performance.getEntriesByType('resource')
    .map(({ name }) => name).filter((url) => url.endsWith('.woff2')));
  expect(fonts.some((url) => /\/oldtab\/.*geist/.test(url))).toBe(true);
  expect(fonts.some((url) => /\/oldtab\/.*ibm-plex-mono/.test(url))).toBe(true);
  for (const [hash, name] of [['matrix', 'Failure Matrix'], ['repair', 'CEGIS Repair Studio'], ['evidence', 'Evidence Vault'], ['lab', 'Live Skew Lab']]) {
    const link = page.getByRole('link', { name });
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await page.goto('./#/' + hash);
    await page.reload();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
});
