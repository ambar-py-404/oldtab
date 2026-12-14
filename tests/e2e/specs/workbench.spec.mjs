import { expect, test } from '../production-fixture.mjs';
import { readFileSync } from 'node:fs';

async function tabTo(page, target) {
  for (let step = 0; step < 60; step++) {
    if (await target.evaluate((node) => node === document.activeElement)) {
      await expect(target).toBeInViewport();
      expect(await target.evaluate((node) => node.matches(':focus-visible'))).toBe(true);
      return;
    }
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

async function activate(page, target) {
  await tabTo(page, target);
  await page.keyboard.press('Enter');
}

async function fitsViewport(page) {
  const { width, scrollWidth } = await page.evaluate(() => ({
    width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(width).toBe(page.viewportSize().width);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

test('four views can be operated by keyboard at compact desktop and mobile widths', async ({ page, context }, info) => {
  const width = info.project.name === 'chromium-mobile' ? 360 : 1280;
  await page.setViewportSize({ width, height: 800 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const link = (name) => page.getByRole('link', { name, exact: true });
  const status = (text) => page.getByRole('status').filter({ hasText: text });
  await page.goto('./#/lab');
  await activate(page, link('Skip to content'));
  await expect(page.getByRole('main')).toBeFocused();
  const input = page.getByRole('textbox', { name: 'Delivery instruction' });
  await tabTo(page, input);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('北口 — keyboard test');
  await activate(page, button('Save instruction'));
  await expect(status('saved')).toBeVisible();
  await activate(page, button('Save from Yesterday’s Tab'));
  await expect(status('Delivery instruction removed')).toContainText('北口 — keyboard test');
  await activate(page, button('Replay with Repair'));
  await expect(status('Delivery instruction preserved')).toBeVisible();
  await activate(page, page.getByText('Inspect request and storage', { exact: true }));
  await expect(page.getByLabel('After storage')).toContainText('北口 — keyboard test');
  await fitsViewport(page);

  await activate(page, link('Failure Matrix'));
  const domain = page.getByRole('combobox', { name: 'Domain' });
  await tabTo(page, domain);
  await page.keyboard.press('End');
  await expect(domain).toHaveValue('billing');
  await activate(page, button('Naive Trap'));
  await expect(page.getByRole('combobox', { name: 'Policy' })).toHaveValue('naive');
  await activate(page, button('Run both domains'));
  await expect(status('Both domains finished')).toBeVisible();
  await activate(page, button('Deliberate clear'));
  await expect(page.getByLabel('Witness case ID')).toContainText('Billing-clear');
  await fitsViewport(page);

  await activate(page, link('CEGIS Repair Studio'));
  await activate(page, button('Verify policies'));
  await expect(status('Verification complete')).toBeVisible();
  await activate(page, page.getByText('Inspect deliberate-clear witness', { exact: true }));
  await expect(page.getByLabel('Witness case ID')).toContainText('clear');
  await fitsViewport(page);

  await activate(page, link('Evidence Vault'));
  await expect(status('CLI and browser match')).toBeVisible();
  await activate(page, page.getByText('Inspect evidence JSON', { exact: true }));
  await activate(page, button('Show canonical JSON'));
  await expect(button('Show formatted JSON')).toHaveAttribute('aria-pressed', 'true');
  await activate(page, button('Copy Node test'));
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('await replay(');
  const downloadEvent = page.waitForEvent('download');
  await activate(page, link('Download evidence bundle'));
  const bytes = readFileSync(await (await downloadEvent).path());
  expect(JSON.parse(bytes).report.verdict).toBe('pass');
  await fitsViewport(page);
});

// Hold a single outgoing command. The real production worker computes and returns every result.
async function holdNextCommand(page) {
  await page.addInitScript(() => {
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...args) {
      if (window.holdWorkerAction && args[0]?.command?.action === window.holdWorkerAction) {
        window.holdWorkerAction = undefined;
        const message = args[0];
        window.heldCommands ??= [];
        window.heldCommands.push(() => new Promise((done) => {
          const received = ({ data }) => {
            if (data.id !== message.id) return;
            this.removeEventListener('message', received);
            done();
          };
          this.addEventListener('message', received);
          original.apply(this, args);
        }));
        return;
      }
      return original.apply(this, args);
    };
  });
}

test('a pending Lab replay cannot expose the previous note or replace a newer Studio selection', async ({ page }) => {
  await holdNextCommand(page);
  await page.goto('./#/lab');
  const legacy = page.getByRole('button', { name: 'Save from Yesterday’s Tab' });
  await legacy.click();
  await expect(page.getByRole('status')).toContainText('Delivery instruction removed');
  await page.getByRole('textbox', { name: 'Delivery instruction' }).fill('Latest note only');
  await page.getByRole('button', { name: 'Save instruction' }).click();
  await expect(page.getByRole('status')).toContainText('saved');
  await page.evaluate(() => { window.holdWorkerAction = 'replay'; });
  await legacy.click();
  await expect(page.getByRole('status')).toContainText('Running');
  await page.getByRole('link', { name: 'Evidence Vault' }).click();
  await expect(page.getByRole('link', { name: 'Download evidence bundle' })).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText(/incomplete|running/i);

  await page.getByRole('link', { name: 'CEGIS Repair Studio' }).click();
  await page.getByRole('button', { name: 'Verify policies' }).click();
  await expect(page.getByRole('status')).toContainText('Verification complete');
  await page.evaluate(() => window.heldCommands.shift()());
  await page.getByRole('link', { name: 'Live Skew Lab' }).click();
  await expect(page.getByRole('status')).toContainText('Latest note only');
  await page.getByRole('link', { name: 'Evidence Vault' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'CLI and browser match' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Report parity' })).toContainText('20 executed');
});

test('a pending Matrix rerun hides its previous verification in the Vault', async ({ page }) => {
  await holdNextCommand(page);
  await page.goto('./#/matrix');
  const both = page.getByRole('button', { name: 'Run both domains' });
  await both.click();
  await expect(page.getByRole('status')).toContainText('Both domains finished');
  await page.evaluate(() => { window.holdWorkerAction = 'matrix'; });
  await both.click();
  await expect(page.getByRole('status')).toContainText('Running');
  await page.getByRole('link', { name: 'Evidence Vault' }).click();
  await expect(page.getByRole('link', { name: 'Download evidence bundle' })).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText(/incomplete|running/i);
  await page.evaluate(() => window.heldCommands.shift()());
  await expect(page.getByRole('status').filter({ hasText: 'CLI and browser match' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Report parity' })).toContainText('10 executed');
});

test('late Lab and Matrix replies preserve the latest Billing policy selection after a Studio run', async ({ page }) => {
  await holdNextCommand(page);
  await page.goto('./#/lab');
  await page.evaluate(() => { window.holdWorkerAction = 'replay'; });
  await page.getByRole('button', { name: 'Save from Yesterday’s Tab' }).click();
  await page.getByRole('link', { name: 'Failure Matrix' }).click();
  const run = page.getByRole('button', { name: 'Run both domains' });
  await expect(run).toBeEnabled();
  await page.evaluate(() => { window.holdWorkerAction = 'matrix'; });
  await run.click();
  await page.getByRole('link', { name: 'CEGIS Repair Studio' }).click();
  await page.getByRole('button', { name: 'Verify policies' }).click();
  await page.getByRole('link', { name: 'Failure Matrix' }).click();
  await page.getByRole('combobox', { name: 'Domain' }).selectOption('billing');
  await page.getByRole('button', { name: 'Naive Trap' }).click();
  await run.click();
  await expect(page.getByRole('status')).toContainText('Both domains finished');
  await page.getByRole('link', { name: 'Evidence Vault' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'CLI and browser match' })).toBeVisible();
  await expect(page.getByRole('status', { includeHidden: true }).filter({ hasText: 'Verification complete' })).toBeAttached();
  await page.evaluate(async () => {
    await window.heldCommands.pop()();
    await window.heldCommands.pop()();
  });
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download evidence bundle' }).click();
  const bundle = JSON.parse(readFileSync(await (await download).path()));
  expect(bundle.contract.domain).toBe('Billing');
  expect(bundle.policy.explicitEmpty).toBe('ignore');
  expect(bundle.report.counts.executed).toBe(10);
  expect(bundle.report.smallest.byClass['deliberate-clear'].payload.caseId).toBe('Billing-clear-empty');
});
