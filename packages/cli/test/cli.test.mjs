import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const entry = fileURLToPath(new URL('../bin/oldtab.mjs', import.meta.url));
const base = new URL('../../fixtures/dist/baseline.js', import.meta.url);
const fixed = new URL('../../fixtures/dist/repaired.js', import.meta.url);
const fixture = fileURLToPath(new URL('../../fixtures/src/order-contract.json', import.meta.url));
const run = (args) => spawnSync(process.execPath, [entry, ...args], { encoding: 'utf8' });
const options = (adapter, contract = fixture) => ['--adapter', fileURLToPath(adapter), '--contract', contract];

test('audit writes one canonical JSON document and exits 1 for a completed failure', () => {
  const result = run(['audit', ...options(base), '--format', 'json']);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stderr, '');
  const report = JSON.parse(result.stdout);
  assert.equal(report.verdict, 'fail');
  assert.equal(report.smallest.overall.payload.status, 200);
  assert.equal(result.stdout.includes('\n'), false);
});

test('replay loads adapter and contract paths containing spaces and URL characters', () => {
  const dir = mkdtempSync(join(tmpdir(), 'old tab # '));
  try {
    const module = join(dir, 'repaired #% adapter.mjs');
    const contract = join(dir, 'the contract.json');
    writeFileSync(module, 'export { default } from ' + JSON.stringify(fixed.href));
    const inputs = ['--adapter', module, '--contract', contract, '--case', 'Order-omit'];
    writeFileSync(contract, JSON.stringify({ domain: 'Order', cases: [{
      id: 'Order-omit', clientVersion: 'v1', serverVersion: 'v2', expectedStatus: 200,
      seed: { recipient: 'Ada', deliveryInstructions: '北口へ 🪴' },
      edit: [{ op: 'set', path: '/recipient', value: 'Bea' }],
    }], exclusions: [] }));
    const result = run(['replay', ...inputs]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /PASS.*Order/s);
    assert.equal(result.stderr, '');
    const json = run(['replay', ...inputs, '--format', 'json']);
    assert.equal(JSON.parse(json.stdout).cases[0].execution.after.deliveryInstructions, '北口へ 🪴');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('rejects invalid flags, missing cases, duplicate JSON and invalid adapters with stderr and exit 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'old tab error '));
  try {
    const malformed = join(dir, 'duplicate.json');
    const adapter = join(dir, 'invalid.mjs');
    writeFileSync(malformed, '{"domain":"Order","domain":"Billing"}');
    writeFileSync(adapter, 'export default {};');
    for (const args of [
      ['run'], ['audit', ...options(base), '--format', 'xml'],
      ['audit', ...options(base), '--adapter', 'duplicate'],
      ['audit', ...options(base), '--case', 'Order-omit'],
      ['replay', ...options(base), '--case', 'missing'],
      ['audit', ...options(base, malformed), '--format', 'json'],
      ['audit', '--adapter', adapter, '--contract', fixture],
    ]) {
      const result = run(args);
      assert.equal(result.status, 2, args.join(' '));
      assert.equal(result.stdout, '');
      assert.match(result.stderr, /oldtab:/i);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('reports adapter execution errors with exit 2, JSON stdout and diagnostics on stderr', () => {
  const dir = mkdtempSync(join(tmpdir(), 'old tab execution '));
  try {
    const module = join(dir, 'throwing.mjs');
    writeFileSync(module, 'export default { read() { throw Error("bad read"); }, serialize() {}, apply() {} };');
    const result = run(['audit', '--adapter', module, '--contract', fixture, '--format', 'json']);
    assert.equal(result.status, 2);
    assert.equal(JSON.parse(result.stdout).counts.errors, 2);
    assert.match(result.stderr, /bad read/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('JSON stdout stays canonical while adapter import and execution log diagnostics', () => {
  const dir = mkdtempSync(join(tmpdir(), 'old tab logs '));
  try {
    const module = join(dir, 'logging.mjs');
    writeFileSync(module, [
      'import adapter from ' + JSON.stringify(fixed.href),
      'import { writeSync } from "node:fs"',
      'console.log("import diagnostic")',
      'writeSync(1, "direct diagnostic\\n")',
      'export default { ...adapter, read(...args) { process.stdout.write("read diagnostic\\n"); return adapter.read(...args); } }',
    ].join('\n'));
    const result = run(['audit', '--adapter', module, '--contract', fixture, '--format', 'json']);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).verdict, 'pass');
    assert.match(result.stderr, /import diagnostic/);
    assert.match(result.stderr, /read diagnostic/);
    assert.match(result.stderr, /direct diagnostic/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('noisy replay emits the exact report and completes independently of adapter background work', () => {
  const dir = mkdtempSync(join(tmpdir(), 'old tab noisy replay '));
  try {
    const module = join(dir, 'background.mjs');
    writeFileSync(module, [
      'import adapter from ' + JSON.stringify(base.href),
      'import { writeSync } from "node:fs"',
      'function burst(stage) {',
      '  for (let i = 0; i < 8; i++) {',
      '    console.log("n".repeat(4096), stage, i)',
      '    writeSync(1, stage + "-fd-" + i + "\\n")',
      '  }',
      '}',
      'burst("imported")',
      'process.send?.({ event: "adapter-ready" })',
      'setTimeout(() => console.error("background timer completed"), 3000)',
      'export default { ...adapter, apply(...args) { burst("executed"); return adapter.apply(...args); } }',
    ].join('\n'));
    const args = ['replay', '--case', 'Order-omit', '--contract', fixture, '--format', 'json', '--adapter'];
    const expected = run([...args, fileURLToPath(base)]);
    assert.equal(expected.status, 1, expected.stderr);
    const result = run([...args, module]);
    assert.equal(result.status, 1, result.stderr.slice(-1024));
    assert.equal(result.stdout, expected.stdout);
    for (const stage of ['imported', 'executed']) {
      for (let i = 0; i < 8; i++) {
        assert.ok(result.stderr.includes(stage + ' ' + i + '\n'));
        assert.ok(result.stderr.includes(stage + '-fd-' + i + '\n'));
      }
    }
    assert.doesNotMatch(result.stderr, /background timer completed/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
