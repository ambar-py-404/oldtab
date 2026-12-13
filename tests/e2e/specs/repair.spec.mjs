import { expect, test } from '@playwright/test';

test('Repair Studio verifies three recorded policies over the entire frozen suite offline', async ({ page, baseURL }) => {
  const unexpected = [];
  page.on('pageerror', (error) => unexpected.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).origin === new URL(baseURL).origin) await route.continue();
    else { unexpected.push(route.request().url()); await route.abort(); }
  });
  await page.goto('./#/repair');
  await expect(page.getByRole('heading', { name: 'CEGIS Repair Studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Verify policies' }).click();
  await expect(page.getByRole('status')).toContainText('Verification complete');
  const baseline = page.getByRole('region', { name: 'Baseline' });
  const rejected = page.getByRole('region', { name: 'Naive empty-value proposal' });
  const repaired = page.getByRole('region', { name: 'Repair' });
  await expect(baseline).toContainText('6 failed');
  await expect(rejected).toContainText('4 failed');
  await expect(repaired).toContainText('20 passed');
  await rejected.getByText('Inspect deliberate-clear witness').click();
  await expect(rejected.getByLabel('Witness case ID')).toContainText(/^(Order|Billing)-clear-/);
  await expect(rejected.getByLabel('Expected value')).toHaveText(/^(null|"")$/);
  await expect(rejected.getByLabel('Actual value')).not.toHaveText(/^(null|"")$/);
  await expect(rejected.getByLabel('Witness SHA-256')).toHaveText(/^[a-f0-9]{64}$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  expect(unexpected).toEqual([]);
});
