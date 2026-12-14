import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { bundledSuite } from '@oldtab/fixtures';

const harness = fileURLToPath(new URL('../test-support/repair-harness.mjs', import.meta.url));
const adapter = fileURLToPath(new URL('../../fixtures/dist/baseline.js', import.meta.url));

function run(mode, check, adapterSource) {
  const local = mkdtempSync(join(tmpdir(), 'old tab repair # '));
  try {
    const contract = join(local, 'full contract.json');
    const output = join(local, 'new run');
    writeFileSync(contract, JSON.stringify(bundledSuite));
    const module = join(local, 'candidate adapter.mjs');
    if (adapterSource) writeFileSync(module, adapterSource);
    const result = spawnSync(process.execPath,
      [harness, mode, 'repair', '--adapter', adapterSource ? module : adapter, '--contract', contract, '--out', output],
      { encoding: 'utf8', timeout: 20000 });
    assert.equal(result.error, undefined);
    const read = (path) => JSON.parse(readFileSync(join(output, path), 'utf8'));
    check(result, read, output);
  } finally { rmSync(local, { recursive: true, force: true }); }
}

test('repair rejects the naive clear witness, sends it back verbatim and accepts an independently audited candidate', () => {
  run('recover', (result, read) => {
    assert.equal(result.status, 0, result.stderr);
    const run = read('bundle.json');
    assert.equal(run.state, 'accepted');
    assert.equal(run.attempts.length, 2);
    const rejected = run.attempts[0];
    assert.equal(rejected.outcome, 'rejected');
    assert.equal(rejected.origin, 'scripted-test');
    const witness = read('attempt-1-witness.json');
    assert.equal(witness.payload.failureClass, 'deliberate-clear');
    assert.deepEqual(read('attempt-2-input.json').counterexample, witness);
    assert.equal(run.attempts[1].outcome, 'accepted');
    assert.equal(read('attempt-2-report.json').counts.passed, 20);
    assert.deepEqual(read('accepted-patch.json'), read('attempt-2-proposal.json'));
    assert.equal(read('scripted-control-report.json').counts.failed, 4);
  });
});

test('repair reruns a repeated candidate and exhausts three valid failures with one escalation', () => {
  run('exhaust', (result, read, output) => {
    assert.equal(result.status, 1, result.stderr);
    const bundle = read('bundle.json');
    assert.equal(bundle.state, 'exhausted');
    assert.equal(bundle.attempts.length, 3);
    assert.deepEqual(bundle.attempts.map(({ outcome }) => outcome), ['rejected', 'rejected', 'rejected']);
    assert.deepEqual(read('attempt-1-report.json'), read('attempt-3-report.json'));
    assert.deepEqual(read('provenance.json').attempts.map(({ effort }) => effort), ['medium', 'medium', 'high']);
    assert.equal(existsSync(join(output, 'accepted-patch.json')), false);
  });
});

for (const [mode, diagnostic] of Object.entries({
  malformed: /JSON/i, duplicate: /Duplicate/i, stale: /baseline digest/i, bounds: /path|value/i,
  duplicatePath: /unique|duplicate/i, wrongValue: /path|value/i, overBudget: /one to four/i,
  timeout: /timed out/i, processError: /exited/i, oversized: /proposal size limit/i,
  empty: /JSON/i, truncated: /JSON/i, trailing: /JSON/i, invalidUtf8: /utf-8/i,
  extraField: /schema/i, extraOpField: /operation/i,
})) {
  test('repair treats ' + mode + ' as an incomplete tooling failure', () => {
    run(mode, (result, read, output) => {
      assert.equal(result.status, 2, result.stderr);
      assert.match(result.stderr, diagnostic);
      const bundle = read('bundle.json');
      assert.equal(bundle.state, 'incomplete');
      assert.equal(bundle.attempts.length, 1);
      assert.equal(bundle.attempts[0].outcome, 'tooling-error');
      assert.equal(existsSync(join(output, 'attempt-1-report.json')), false);
      assert.equal(existsSync(join(output, 'accepted-patch.json')), false);
    });
  });
}

test('a stale retry preserves the rejected report and stops with an incomplete bundle', () => {
  run('staleOnRetry', (result, read, output) => {
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /baseline digest/i);
    const bundle = read('bundle.json');
    assert.equal(bundle.state, 'incomplete');
    assert.deepEqual(bundle.attempts.map(({ outcome }) => outcome), ['rejected', 'tooling-error']);
    const first = bundle.attempts[0];
    assert.deepEqual(bundle.manifest.proposalSha256, [first.proposalSha256]);
    assert.equal(bundle.manifest.canonicalReportSha256, first.reportSha256);
    assert.equal(read('attempt-2-input.json').counterexample.sha256, first.witnessSha256);
    for (const name of ['attempt-2-proposal.json', 'attempt-2-report.json', 'attempt-3-input.json', 'accepted-patch.json']) {
      assert.equal(existsSync(join(output, name)), false);
    }
  });
});

const baselineUrl = new URL('../../fixtures/dist/baseline.js', import.meta.url).href;
for (const [label, exports, pattern] of [
  ['drift', 'export const baselinePolicy = { ...frozen, missing: "retain" }; export default createAdapter(baselinePolicy);', /frozen baseline/i],
  ['divergence', 'export { frozen as baselinePolicy }; export default createAdapter({ ...frozen, missing: "retain" });', /baseline.*report/i],
]) {
  test('repair rejects baseline ' + label + ' before invoking the proposer', () => {
    run('recover', (result, _read, output) => {
      assert.equal(result.status, 2, result.stderr);
      assert.match(result.stderr, pattern);
      assert.equal(existsSync(join(output, 'attempt-1-input.json')), false);
    }, 'import { baselinePolicy as frozen, createAdapter } from ' + JSON.stringify(baselineUrl) + '; export { createAdapter }; ' + exports);
  });
}

test('repair times out a proposer and terminates its helper', () => {
  run('timeoutTree', (result, read) => {
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /timed out/i);
    const { pid } = read('helper.json');
    try {
      assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
    } finally {
      try { process.kill(pid, 'SIGKILL'); } catch {}
    }
  });
});

test('repair decodes a valid candidate exactly at the 64 KiB bound', () => {
  run('limit', (result, read) => {
    assert.equal(result.status, 1, result.stderr);
    assert.equal(read('bundle.json').state, 'exhausted');
    assert.equal(read('attempt-1-report.json').counts.failed, 4);
  });
});
