import { expect, test } from '../production-fixture.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { canonicalize } from '@oldtab/core';

import pins from '../../../docs/evidence/slice-4/cli-digests.json' with { type: 'json' };

const note = '北口へ 🪴 — brief ring';
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const committed = readFileSync(new URL('../../../docs/evidence/slice-3/accepted-report.json', import.meta.url));

async function download(page, label) {
  const event = page.waitForEvent('download');
  await page.getByRole('link', { name: label, exact: true }).click();
  return readFileSync(await (await event).path());
}

test('direct Vault route verifies the recorded CLI revision, delivers canonical evidence and copies an executable replay test', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./#/evidence');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Evidence Vault' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'CLI and browser match' })).toBeVisible();
  await expect(page.getByLabel('Committed CLI digest')).toHaveText(sha(committed));
  await expect(page.getByLabel('Browser digest')).toHaveText(sha(committed));
  const bundle = await download(page, 'Download evidence bundle');
  const artifact = JSON.parse(bundle);
  expect(bundle.toString()).toBe(canonicalize(artifact));
  expect(canonicalize(artifact.report)).toBe(committed.toString());
  expect(artifact.manifest.canonicalReportSha256).toBe(sha(committed));
  expect(artifact.bundleSha256).toBe(sha(canonicalize(artifact.manifest)));
  expect(artifact.bundleSha256).toBe(pins.studio.bundleSha256);
  expect(artifact.proposals.length).toBeGreaterThan(0);
  expect(artifact.manifest.witnessSha256.length).toBeGreaterThan(0);
  await expect(page.getByLabel('Bundle SHA-256')).toHaveText(artifact.bundleSha256);
  await expect(page.getByLabel('Download SHA-256')).toHaveText(sha(bundle));
  await page.getByText('Inspect evidence JSON', { exact: true }).click();
  await expect(page.getByLabel('Evidence JSON')).toContainText(artifact.bundleSha256);
  await page.getByRole('button', { name: 'Copy bundle digest' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(artifact.bundleSha256);
  await page.getByRole('button', { name: 'Copy download digest' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(sha(bundle));
  await page.getByRole('button', { name: 'Copy Node test' }).click();
  const snippet = await page.evaluate(() => navigator.clipboard.readText());
  expect(snippet).toContain("from '@oldtab/core'");
  expect(snippet).toContain('await replay(');
  const run = (policy) => spawnSync(process.execPath, ['--input-type=module'], {
    cwd: repo, input: snippet, encoding: 'utf8', env: { ...process.env, OLDTAB_TEST_POLICY: policy },
  });
  const repaired = run('repaired');
  expect(repaired.status, repaired.stderr + repaired.stdout).toBe(0);
  const broken = run('baseline');
  expect(broken.status, broken.stderr + broken.stdout).toBe(1);
  expect(broken.stdout).toContain('AssertionError');
});

test('judge completes the Unicode loss in two clicks and inspects its honest one-case evidence', async ({ page }, info) => {
  const desktop = info.project.name === 'chromium-desktop';
  if (desktop) await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const start = Date.now();
  await page.goto('./#/lab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  const input = page.getByRole('textbox', { name: 'Delivery instruction' });
  const save = page.getByRole('button', { name: 'Save from Yesterday’s Tab' });
  if (desktop) {
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(save).toBeInViewport({ ratio: 1 });
  }
  await input.fill(note);
  await page.getByRole('button', { name: 'Save instruction' }).click();
  await expect(page.getByRole('status')).toContainText('saved');
  await save.click();
  const result = page.getByRole('status');
  await expect(result).toContainText('200 OK');
  await expect(result).toContainText('Delivery instruction removed');
  const removed = page.locator('del').filter({ hasText: note });
  await expect(removed).toBeVisible();
  if (desktop) await expect(removed).toBeInViewport({ ratio: 1 });
  expect(Date.now() - start).toBeLessThan(15_000);
  expect(await removed.evaluate((node) => getComputedStyle(node.closest('.result')).animationName)).toBe('none');
  await page.getByRole('link', { name: 'Evidence Vault' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'No committed CLI digest for this run' })).toBeVisible();
  const bundle = JSON.parse(await download(page, 'Download evidence bundle'));
  expect(bundle.manifest.scope.caseId).toBe('Order-custom-omit');
  expect(bundle.report.smallest.overall.payload.before.deliveryInstructions).toBe(note);
  expect(bundle.report.counts.executed).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
});

test('Vault calls out a mismatched CLI pin and keeps unverified data inspectable', async ({ page }) => {
  await page.route(/\/oldtab\/assets\/studio\.worker-[^/]+\.js$/, async (route) => {
    const asset = await route.fetch();
    const original = await asset.text();
    const altered = original.replaceAll(sha(committed), '0'.repeat(64));
    expect(altered).not.toBe(original);
    await route.fulfill({ response: asset, body: altered });
  });
  await page.goto('./#/evidence');
  await expect(page.getByRole('status').filter({ hasText: 'CLI and browser mismatch' })).toBeVisible();
  await expect(page.getByLabel('Committed CLI digest')).toHaveText('0'.repeat(64));
  await expect(page.getByLabel('Browser digest')).toHaveText(sha(committed));
  await expect(page.getByRole('link', { name: 'Download evidence bundle' })).toBeVisible();
});

for (const domain of ['order', 'billing']) {
  test('copied naive regression detects the clear defect in ' + domain, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./#/matrix');
    await page.getByRole('combobox', { name: 'Domain' }).selectOption(domain);
    await page.getByRole('combobox', { name: 'Policy' }).selectOption('naive');
    await page.getByRole('button', { name: 'Run selected domain' }).click();
    await expect(page.getByRole('status')).toContainText('finished');
    await page.getByRole('link', { name: 'Evidence Vault' }).click();
    await page.getByRole('button', { name: 'Copy Node test' }).click();
    const snippet = await page.evaluate(() => navigator.clipboard.readText());
    const run = (policy) => spawnSync(process.execPath, ['--input-type=module'], {
      cwd: repo, input: snippet, encoding: 'utf8', env: { ...process.env, OLDTAB_TEST_POLICY: policy },
    });
    expect(run('repaired').status).toBe(0);
    const broken = run('naive');
    expect(broken.status).toBe(1);
    expect(broken.stdout).toContain('AssertionError');
    const unknown = run('typo');
    expect(unknown.status).toBe(1);
    expect(unknown.stderr).toContain('Unknown OLDTAB_TEST_POLICY');
  });
}

test('a late Studio response keeps the newer Matrix selection in the Vault', async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route(/\/oldtab\/assets\/studio\.worker-[^/]+\.js$/, async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto('./#/repair');
  await page.getByRole('button', { name: 'Verify policies' }).click();
  await page.getByRole('link', { name: 'Failure Matrix' }).click();
  await page.getByRole('button', { name: 'Run selected domain' }).click();
  await expect(page.getByRole('status')).toContainText('finished');
  release();
  await expect(page.getByRole('status', { includeHidden: true }).filter({ hasText: 'Verification complete' })).toBeAttached();
  await page.getByRole('link', { name: 'Evidence Vault' }).click();
  const artifact = JSON.parse(await download(page, 'Download evidence bundle'));
  expect(artifact.contract.domain).toBe('Order');
});
