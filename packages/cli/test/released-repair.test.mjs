import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { audit, sha256 } from '@oldtab/core';
import { applyProposal, baselinePolicy, bundledSuite, createDemoAdapter } from '@oldtab/fixtures';

const root = new URL('../../../docs/evidence/slice-3/', import.meta.url);
const read = (file) => JSON.parse(readFileSync(new URL(file, root), 'utf8'));

test('replays the published Codex proposal and the separately attributed negative control offline', async () => {
  const bundle = read('bundle.json');
  assert.equal(bundle.state, 'accepted');
  assert.equal(await sha256(bundle.manifest), bundle.bundleSha256);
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
  assert.equal(await sha256(rejected), bundle.manifest.scriptedReportSha256);
  assert.deepEqual(rejected.smallest.byClass['deliberate-clear'], read('scripted-control-witness.json'));
});
