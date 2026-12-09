import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import goldens from '../../../packages/fixtures/test/skew-goldens.json' with { type: 'json' };

const fixtureRoot = new URL('../../../packages/fixtures/', import.meta.url);
const entry = fileURLToPath(new URL('../../../packages/cli/bin/oldtab.mjs', import.meta.url));
const rowNames = ['Omitted field clobber', 'Nested partial wipe', 'Stale default reset', 'Deliberate clear'];
const policies = ['baseline', 'naive', 'repaired'];

function cliReport(domain, policy) {
  const args = [entry, 'audit', '--adapter', fileURLToPath(new URL('dist/' + policy + '.js', fixtureRoot)),
    '--contract', fileURLToPath(new URL('src/' + domain + '-suite.json', fixtureRoot)), '--format', 'json'];
  try {
    return execFileSync(process.execPath, args);
  } catch (error) {
    expect(error.status).toBe(1);
    expect(policy).not.toBe('repaired');
    return error.stdout;
  }
}

test('runs both domains and inspects the selected scope and its pinned smallest witness', async ({ page }) => {
  await page.goto('./#/matrix');
  const selector = page.getByRole('combobox', { name: 'Domain' });
  await expect(selector).toBeVisible();
  const status = page.getByRole('status');
  await page.getByRole('button', { name: 'Run both domains' }).click();
  await expect(status).toContainText('Both domains finished');
  const inspector = page.getByRole('region', { name: 'Case evidence' });
  for (const domain of ['order', 'billing']) {
    await selector.selectOption(domain);
    for (let slot = 0; slot < rowNames.length; slot++) {
      const cell = page.getByRole('button', { name: rowNames[slot] });
      await cell.click();
      await expect(inspector.getByLabel('Executed cases')).toHaveText(slot === 2 ? '4' : '2');
      await expect(inspector.getByLabel('Excluded cases')).toHaveText(slot === 3 ? '2' : '1');
      if (slot === 3) {
        await expect(inspector).toContainText('All cases in this class passed.');
      } else {
        const witness = goldens[domain].rows[slot].witness;
        await expect(inspector.getByLabel('Witness case ID')).toHaveText(witness.payload.caseId);
        await expect(inspector.getByLabel('Witness pointer')).toHaveText(witness.payload.pointer);
        await expect(inspector.getByLabel('Witness SHA-256')).toHaveText(witness.sha256);
      }
    }
  }

  await page.getByRole('combobox', { name: 'Policy' }).selectOption('naive');
  await page.getByRole('button', { name: 'Run selected domain' }).click();
  await expect(status).toContainText('User Billing Profile finished');
  await page.getByRole('button', { name: 'Deliberate clear' }).click();
  await expect(inspector.getByLabel('Witness case ID')).toHaveText('Billing-clear-empty');
  await expect(inspector.getByLabel('Witness SHA-256')).toHaveText(goldens.billing.rows[3].witness.sha256);
  await expect(inspector.getByLabel('Request payload')).toContainText('"invoiceEmail": ""');
  await expect(inspector.getByLabel('Failed cases')).toHaveText('2');
  await page.getByRole('row', { name: /Nested partial wipe/ }).getByText('Pass', { exact: true }).click();
  await expect(inspector).toContainText('All cases in this class passed.');
  await page.getByRole('button', { name: 'Deliberate clear' }).focus();
  await page.keyboard.press('Enter');
  await expect(inspector.getByLabel('Witness pointer')).toHaveText('/invoiceEmail');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
});

test('production browser bytes match the real CLI for both domains under all three policies', async ({ page, baseURL }) => {
  const unexpected = [];
  page.on('pageerror', (error) => unexpected.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') unexpected.push(message.text()); });
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (new URL(url).origin === new URL(baseURL).origin) await route.continue();
    else { unexpected.push(url); await route.abort(); }
  });
  await page.goto('./#/matrix');
  const selector = page.getByRole('combobox', { name: 'Domain' });
  await expect(selector).toBeVisible();
  for (const policy of policies) {
    await page.getByRole('combobox', { name: 'Policy' }).selectOption(policy);
    await page.getByRole('button', { name: 'Run both domains' }).click();
    await expect(page.getByRole('status')).toContainText('Both domains finished');
    for (const domain of ['order', 'billing']) {
      await selector.selectOption(domain);
      await page.getByRole('link', { name: 'Evidence Vault' }).click();
      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('link', { name: 'Download canonical report' }).click();
      const bytes = readFileSync(await (await downloadPromise).path());
      expect(bytes.equals(cliReport(domain, policy))).toBe(true);
      await expect(page.getByLabel('Report SHA-256')).toHaveText(createHash('sha256').update(bytes).digest('hex'));
      await page.getByRole('link', { name: 'Failure Matrix' }).click();
      await expect(page.getByRole('combobox', { name: 'Policy' })).toHaveValue(policy);
    }
  }
  expect(unexpected).toEqual([]);
});
