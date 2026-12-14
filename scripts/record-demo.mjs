import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'artifacts');
const size = { width: 1280, height: 800 };
await stat(join(root, 'apps/demo/dist/oldtab/index.html'));
await mkdir(output, { recursive: true });
const temp = await mkdtemp(join(output, 'recording-'));
const server = await preview({ root: join(root, 'apps/demo'), preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;

function overlay() {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>
    aside {position:absolute;bottom:16px;left:50%;transform:translateX(-50%);width:max-content;max-width:1160px;
      display:flex;align-items:center;gap:16px;background:#14181b;color:#e6e3dc;border:1px solid #545858;border-radius:6px;
      padding:13px 22px;font:500 17px/1.35 'Geist Variable',sans-serif}
    b {font:600 12px 'IBM Plex Mono',monospace;letter-spacing:.08em;color:#e8b04a;white-space:nowrap}
    i {position:absolute;left:-5px;top:-5px;width:10px;height:10px;border-radius:100%;background:#e8b04a;border:1px solid #14181b}
    i::after {content:'';position:absolute;inset:-2px;border:1px solid #e8b04a;border-radius:100%;opacity:0}
    i.hit::after {animation:ripple .45s ease-out}
    @keyframes ripple {from{transform:scale(1);opacity:1}to{transform:scale(3);opacity:0}}
  </style><aside><b></b><span></span></aside><i></i>`;
  document.body.append(host);
  document.addEventListener('mousemove', e => {
    shadow.querySelector('i').style.transform = 'translate('+e.clientX+'px,'+e.clientY+'px)';
  });
  document.addEventListener('mousedown', () => {
    const dot = shadow.querySelector('i');
    dot.classList.remove('hit'); void dot.offsetWidth; dot.classList.add('hit');
  });
  window.setDemoCaption = ([label, words]) => {
    shadow.querySelector('b').textContent = label;
    shadow.querySelector('span').textContent = words;
  };
}

async function walkthrough(page) {
  await page.goto(origin + '/oldtab/#/lab');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(overlay);
  const pause = ms => page.waitForTimeout(ms);
  const caption = (scene, words) => page.evaluate(args => window.setDemoCaption(args), [scene, words]);
  const button = name => page.getByRole('button', { name, exact: true });
  const label = name => page.getByLabel(name, { exact: true });
  const text = words => page.getByText(words, { exact: true });
  let x = 100, y = 100;
  async function frame(locator) {
    await locator.waitFor({ state: 'visible' });
    const moved = await locator.evaluate(el => {
      const r = el.getBoundingClientRect();
      if (r.top > 45 && r.bottom < 690) return false;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return true;
    });
    if (moved) await pause(850);
  }
  async function click(locator) {
    await frame(locator);
    const box = await locator.boundingBox();
    const destX = box.x + box.width / 2, destY = box.y + box.height / 2;
    for (let i = 1; i <= 14; i++) {
      const t = (1 - Math.cos(Math.PI * i / 14)) / 2;
      await page.mouse.move(x + (destX-x)*t, y + (destY-y)*t);
    }
    x = destX; y = destY;
    await locator.click();
  }
  async function type(locator, value) {
    await click(locator);
    await locator.press('ControlOrMeta+a');
    for (const { segment } of new Intl.Segmenter().segment(value)) {
      await page.keyboard.insertText(segment);
      await pause(24);
    }
  }
  const nav = name => click(page.getByRole('navigation').getByRole('link', { name }));
  await caption('01 / LIVE LAB', 'Two tabs edit one order. Can yesterday’s tab erase a note it never saw?');
  await pause(1800);
  const note = 'North gate 北口 🪴 — ring twice';
  await type(label('Delivery instruction'), note);
  await click(button('Save instruction'));
  await expect(page.getByRole('status')).toContainText('saved');
  await caption('01 / LIVE LAB', 'The note is saved. Now the older tab changes only the recipient.');
  await click(button('Save from Yesterday’s Tab'));
  await expect(page.locator('del')).toHaveText(note);
  await expect(page.getByRole('status')).toContainText('200 OK');
  await caption('01 / LIVE LAB', 'HTTP 200 OK. The recipient changed, but the saved note disappeared.');
  await pause(2400);
  await click(button('Replay with Repair'));
  await expect(page.getByRole('status')).toContainText('Delivery instruction preserved');
  await caption('01 / LIVE LAB', 'Replay the same request from the same starting record. The note survives.');
  await pause(2300);

  await nav('Failure Matrix');
  await caption('02 / MATRIX', 'Run both domains. The baseline loses protected fields in Order and Billing.');
  const both = button('Run both domains');
  await click(both);
  await expect(page.getByRole('status')).toContainText('finished');
  await pause(1800);
  await click(button('Naive Trap'));
  await click(both);
  await expect(page.getByRole('status')).toContainText('finished');
  await click(page.getByRole('row', { name: /Deliberate clear/ }).getByRole('button', { name: /Billing.*Fail/ }));
  await frame(label('Witness pointer'));
  await expect(label('Witness pointer')).toHaveText('/invoiceEmail');
  await caption('02 / MATRIX', 'Smallest Billing witness: the naive handler ignores an intentional empty invoice email.');
  await pause(2400);
  await click(button('Reference'));
  await click(both);
  await expect(page.getByRole('status')).toContainText('finished');
  await caption('02 / MATRIX', 'The reference policy preserves omitted fields and honors explicit clears.');
  await pause(2100);

  await nav('CEGIS Repair Studio');
  await page.evaluate(() => { location.hash = '/studio'; });
  await caption('03 / REPAIR STUDIO', 'Verify the recorded Codex proposal and the scripted negative control locally.');
  await click(button('Verify policies'));
  await expect(page.getByRole('status')).toContainText('Verification complete');
  await frame(page.getByRole('region', { name: 'Repair', exact: true }).getByText('Accepted', { exact: true }));
  await caption('03 / REPAIR STUDIO', 'The naive policy fails four clears. The captured Codex repair passes all 20 cases.');
  await pause(2400);
  await click(text('Inspect deliberate-clear witness'));
  await frame(label('Actual value'));
  await caption('03 / REPAIR STUDIO', 'The witness shows exactly what storage kept when the client asked to clear it.');
  await pause(2100);

  await nav('Custom Sandbox');
  await caption('04 / SANDBOX', 'Try a custom payout schema. The browser runs the verifier offline, with zero API keys.');
  await click(button('Custom Blank'));
  await type(label('Stored v2 Record'), '{"team":"北口","payout":{"rail":"UPI","note":"Friday 🪷"}}');
  await type(label('Legacy v1 Old-Tab Update Payload'), '{"payout":{"rail":"NEFT"}}');
  await type(label('Optional v2 Deliberate Clear field path'), '/payout/note');
  const run = button('Run Custom Audit');
  const mode = label('Backend Update Behavior');
  const result = page.getByRole('region', { name: 'Custom audit result' });
  await click(run);
  const first = result.locator('.sandbox-case').first();
  await frame(first.getByText('/payout/note', { exact: true }));
  await expect(first).toContainText('200 OK');
  await caption('04 / SANDBOX', 'Full overwrite returns 200 yet deletes /payout/note when only the rail changes.');
  await pause(2400);
  await frame(label('Custom report SHA-256'));
  await caption('04 / SANDBOX', 'This SHA-256 identifies the exact canonical report for the failed audit.');
  await pause(2000);
  async function choose(key) {
    await click(mode);
    await mode.press(key);
    await mode.press('Enter');
    await click(run);
  }
  await choose('n');
  await expect(mode).toHaveValue('naive');
  await frame(result.getByText('deliberate-clear', { exact: true }));
  await caption('04 / SANDBOX', 'Ignoring empty values saves the old note, even when the current client explicitly clears it.');
  await pause(2300);
  await choose('End');
  await expect(mode).toHaveValue('deep');
  await expect(result).toContainText('0 violations');
  await frame(result.getByText('PASS', { exact: true }));
  await caption('04 / SANDBOX', 'Safe Deep Merge passes both updates. Zero violations on this custom schema.');
  await pause(2300);

  await nav('Evidence Vault');
  await page.evaluate(() => { location.hash = '/vault'; });
  await expect(page.getByRole('status').filter({ hasText: 'CLI and browser match' })).toBeVisible();
  await caption('05 / EVIDENCE VAULT', 'Back on the frozen Studio run, the browser digest matches the committed CLI digest.');
  await pause(2400);
  await click(text('Inspect evidence JSON'));
  await click(button('Show canonical JSON'));
  await frame(button('Show formatted JSON'));
  await caption('05 / EVIDENCE VAULT', 'Inspect the RFC 8785 canonical JSON or download the exact evidence bytes.');
  await pause(2300);
  await click(button('Copy Node test'));
  await expect(page.getByRole('status').filter({ hasText: 'Node test copied' })).toBeVisible();
  await frame(button('Copy Node test'));
  await caption('05 / EVIDENCE VAULT', 'Copy the Node test to reproduce the storage check in a locally built workspace.');
  await pause(2400);
}

try {
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1,
    permissions: ['clipboard-read','clipboard-write'], recordVideo: { dir: temp, size } });
  const errors = [];
  const start = performance.now();
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const video = page.video();
  await walkthrough(page);
  await page.waitForTimeout(Math.max(0, 66000 - (performance.now() - start)));
  await context.close();
  assert.deepEqual(errors, []);
  const raw = await video.path();
  const bytes = await readFile(raw);
  assert.ok(bytes.length);
  const review = await browser.newPage();
  const metadata = await review.evaluate(async (encoded) => {
    const player = document.createElement('video');
    player.src = 'data:video/webm;base64,' + encoded;
    await new Promise((ok, fail) => { player.onloadedmetadata = ok; player.onerror = fail; });
    if (!Number.isFinite(player.duration)) {
      player.currentTime = 1e6;
      await new Promise(ok => { player.onseeked = ok; });
    }
    return { width: player.videoWidth, height: player.videoHeight,
      duration: Number.isFinite(player.duration) ? player.duration : player.seekable.end(0) };
  }, bytes.toString('base64'));
  assert.equal(metadata.width, size.width);
  assert.equal(metadata.height, size.height);
  assert.ok(metadata.duration >= 60 && metadata.duration <= 80, JSON.stringify(metadata));
  const webm = join(output, 'oldtab-demo.webm');
  await rename(raw, webm);
  console.log(webm, bytes.length, 'bytes', metadata, 'zero page/console errors');
  const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
  const encoder = spawnSync(ffmpeg, ['-hide_banner','-encoders'], { encoding: 'utf8' });
  if (encoder.error?.code === 'ENOENT') console.log('No system FFmpeg found.');
  else {
    assert.equal(encoder.status, 0, encoder.stderr);
    assert.match(encoder.stdout, /\blibx264\b/);
    const mp4 = join(temp, 'oldtab-demo.mp4');
    const conversion = spawnSync(ffmpeg, ['-hide_banner','-loglevel','error','-i',webm,'-c:v','libx264','-crf','17',
      '-pix_fmt','yuv420p','-movflags','+faststart',mp4], { encoding: 'utf8' });
    assert.equal(conversion.status, 0, conversion.stderr);
    await rename(mp4, join(output, 'oldtab-demo.mp4'));
    console.log('MP4', (await stat(join(output, 'oldtab-demo.mp4'))).size, 'bytes');
  }
} finally {
  await browser?.close();
  await server.close();
  await rm(temp, { recursive: true, force: true });
}
