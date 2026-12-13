import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { audit, canonicalize, sha256 } from '@oldtab/core';
import { applyProposal, baselinePolicy, bundledSuite, createDemoAdapter } from '@oldtab/fixtures';

const root = new URL('../../../docs/evidence/slice-3/', import.meta.url);
const read = (file) => JSON.parse(readFileSync(new URL(file, root), 'utf8'));

test('replays the published Codex proposal and the separately attributed negative control offline', async () => {
  const bundle = read('bundle.json');
  assert.equal(bundle.state, 'accepted');
  assert.equal(await sha256(bundle.manifest), bundle.bundleSha256);
  assert.deepEqual(read('baseline.json'), baselinePolicy);
  const baseline = await audit(bundledSuite, createDemoAdapter(baselinePolicy));
  assert.equal(readFileSync(new URL('baseline-report.json', root), 'utf8'), canonicalize(baseline));
  assert.equal(await sha256(baseline), bundle.manifest.baselineReportSha256);
  const provenance = read('provenance.json');
  assert.equal(provenance.sandbox, 'read-only');
  assert.equal(provenance.timeoutMs, 120000);
  assert.equal(provenance.attemptBudget, 3);
  assert.deepEqual(provenance.attempts.map(({ attempt }) => attempt), bundle.attempts.map(({ attempt }) => attempt));
  assert.equal(provenance.attempts.at(-1).model, 'gpt-6.2-sol');
  assert.equal(provenance.attempts.at(-1).effort, 'medium');
  assert.deepEqual(provenance.attempts.at(-1).usage, {
    input_tokens: 27343, cached_input_tokens: 0, output_tokens: 139, reasoning_output_tokens: 0,
  });
  const baselineSha256 = await sha256(baselinePolicy);
  assert.equal(bundle.manifest.baselineSha256, baselineSha256);
  assert.equal(bundle.manifest.contractSha256, await sha256(bundledSuite));
  const accepted = read('accepted-patch.json');
  const terminal = bundle.attempts.at(-1);
  assert.equal(terminal.origin, 'codex');
  assert.equal(await sha256(accepted), terminal.proposalSha256);
  const repaired = await audit(bundledSuite, createDemoAdapter(applyProposal(baselinePolicy, accepted, baselineSha256)));
  assert.deepEqual(repaired, read('accepted-report.json'));
  assert.equal(await sha256(repaired), bundle.manifest.canonicalReportSha256);
  assert.equal(repaired.counts.passed, 20);

  const control = read('scripted-control-proposal.json');
  assert.equal(control.origin, 'scripted-negative-control');
  assert.equal(await sha256(control.proposal), control.proposalSha256);
  const rejected = await audit(bundledSuite, createDemoAdapter(applyProposal(baselinePolicy, control.proposal, baselineSha256)));
  assert.equal(rejected.counts.failed, 4);
  assert.equal(readFileSync(new URL('scripted-control-report.json', root), 'utf8'), canonicalize(rejected));
  assert.equal(await sha256(rejected), bundle.manifest.scriptedReportSha256);
  assert.deepEqual(rejected.smallest.byClass['deliberate-clear'], read('scripted-control-witness.json'));
});
