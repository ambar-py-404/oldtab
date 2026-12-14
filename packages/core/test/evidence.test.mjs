import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import * as core from '../dist/index.js';

const contract = { domain: 'Example', cases: [
  { id: 'b', clientVersion: 'v1', serverVersion: 'v2', expectedStatus: 200,
    seed: { name: 'Ada', note: '北口 🪴' }, edit: [{ op: 'set', path: '/name', value: 'Bea' }] },
  { id: 'a', clientVersion: 'v1', serverVersion: 'v2', expectedStatus: 200,
    seed: { name: 'Ann', note: 'Gate 7', extra: true }, edit: [{ op: 'set', path: '/name', value: 'Bo' }] },
], exclusions: [{ id: 'excluded', reason: 'unsupported client' }] };
const adapter = {
  read: (record) => record,
  serialize: (_view, [edit]) => ({ method: 'PUT', path: '/records', headers: {}, body: { name: edit.value } }),
  apply: ({ request }) => ({ status: 200, record: request.body }),
};
const hash = (text) => createHash('sha256').update(text).digest('hex');

test('binds canonical report, policy, witnesses by case and invariant, and proposals in attempt order', async () => {
  const report = await core.audit(contract, adapter);
  const policy = { missing: 'drop' };
  const proposals = [{ patch: 'second alphabetically' }, { patch: 'first alphabetically' }];
  const bundle = await core.createEvidenceBundle(contract, report, { policy, proposals });
  const expectedWitnesses = [...report.witnesses].sort((a, b) => (
    a.payload.caseId < b.payload.caseId ? -1 : a.payload.caseId > b.payload.caseId ? 1
      : a.payload.invariantId < b.payload.invariantId ? -1 : 1
  ));
  assert.deepEqual(bundle.manifest.witnessSha256, expectedWitnesses.map((witness) => witness.sha256));
  assert.deepEqual(bundle.manifest.proposalSha256, proposals.map((proposal) => hash(core.canonicalize(proposal))));
  assert.equal(bundle.manifest.policySha256, hash(core.canonicalize(policy)));
  assert.equal(bundle.manifest.canonicalReportSha256, hash(core.canonicalize(report)));
  assert.equal(bundle.manifest.contractSha256, hash(core.canonicalize(contract)));
  assert.equal(bundle.bundleSha256, hash(core.canonicalize(bundle.manifest)));
  assert.equal(core.canonicalize(bundle).endsWith('\n'), false);
  assert.match(core.canonicalize(bundle), /北口 🪴/);
});

test('parity is tied to the contract and policy revision and reports mismatch explicitly', async () => {
  const report = await core.audit(contract, adapter);
  const bundle = await core.createEvidenceBundle(contract, report, { policy: { missing: 'drop' } });
  const pin = {
    contractSha256: bundle.manifest.contractSha256,
    policySha256: bundle.manifest.policySha256,
    reportSha256: bundle.manifest.canonicalReportSha256,
  };
  assert.equal(await core.compareEvidence(bundle, pin), 'match');
  assert.equal(await core.compareEvidence(bundle, { ...pin, reportSha256: '0'.repeat(64) }), 'mismatch');
  assert.equal(await core.compareEvidence(bundle, { ...pin, contractSha256: '1'.repeat(64) }), 'mismatch');
  assert.equal(await core.compareEvidence(bundle, { ...pin, policySha256: '2'.repeat(64) }), 'mismatch');
  assert.equal(await core.compareEvidence(bundle), 'unrecorded');
});

test('refuses incomplete audits, cross-contract witnesses and wrong replay scopes', async () => {
  const report = await core.replay(contract, adapter, 'b');
  await assert.rejects(core.createEvidenceBundle(contract, report, { policy: {} }), /incomplete/i);
  await assert.rejects(core.createEvidenceBundle(contract, report, { policy: {}, caseId: 'a' }), /incomplete/i);
  const ready = await core.createEvidenceBundle(contract, report, { policy: {}, caseId: 'b' });
  assert.deepEqual(ready.manifest.scope, { caseId: 'b' });
  const tampered = structuredClone(report);
  tampered.witnesses[0].payload.contractSha256 = '0'.repeat(64);
  await assert.rejects(core.createEvidenceBundle(contract, tampered, { policy: {}, caseId: 'b' }), /witness/i);
  const errored = await core.audit(contract, { ...adapter, apply() { throw Error('unavailable'); } });
  await assert.rejects(core.createEvidenceBundle(contract, errored, { policy: {} }), /incomplete/i);
});

test('rejects missing executions and missing predicates for an otherwise complete report', async () => {
  const report = await core.audit(contract, adapter);
  const missing = structuredClone(report);
  delete missing.cases[0].execution;
  await assert.rejects(core.createEvidenceBundle(contract, missing, { policy: {} }));
  const truncated = structuredClone(report);
  truncated.witnesses = truncated.witnesses.filter(({ payload }) => payload.pointer !== '/extra');
  await assert.rejects(core.createEvidenceBundle(contract, truncated, { policy: {} }));
});

test('snapshots before hashing and checks the report bytes before declaring parity', async () => {
  const report = await core.audit(contract, adapter);
  const pending = core.createEvidenceBundle(contract, report, { policy: {} });
  report.cases.pop();
  const bundle = await pending;
  assert.equal(bundle.report.cases.length, 2);
  const pin = {
    contractSha256: bundle.manifest.contractSha256,
    policySha256: bundle.manifest.policySha256,
    reportSha256: bundle.manifest.canonicalReportSha256,
  };
  const changed = structuredClone(bundle);
  changed.report.cases.pop();
  assert.equal(await core.compareEvidence(changed, pin), 'mismatch');
});

test('compares canonical content independently of JSON member order and checks all evidence bytes', async () => {
  const input = structuredClone(contract);
  const report = await core.audit(input, adapter);
  const policy = { missing: 'drop' };
  const proposals = [{ mode: 'drop' }];
  const supporting = structuredClone(report);
  const bundle = await core.createEvidenceBundle(input, report, { policy, proposals, supportingReports: [supporting] });
  const pin = {
    contractSha256: bundle.manifest.contractSha256,
    policySha256: bundle.manifest.policySha256,
    reportSha256: bundle.manifest.canonicalReportSha256,
  };
  function reverseKeys(value) {
    if (Array.isArray(value)) return value.map(reverseKeys);
    if (value === null || typeof value !== 'object') return value;
    return Object.fromEntries(Object.keys(value).reverse().map((key) => [key, reverseKeys(value[key])]));
  }
  assert.equal(await core.compareEvidence(reverseKeys(bundle), pin), 'match');
  const changes = [
    (copy) => { copy.report.cases[0].execution.after.name = 'Ben'; },
    (copy) => { copy.report.witnesses.pop(); },
    (copy) => { copy.supportingReports[0].witnesses.pop(); },
    (copy) => { copy.bundleSha256 = '0'.repeat(64); },
    (copy) => { copy.manifest.canonicalReportSha256 = '0'.repeat(64); },
    (copy) => { copy.proposals[0].mode = 'Drop'; },
  ];
  for (const change of changes) {
    const copy = structuredClone(bundle);
    change(copy);
    assert.equal(await core.compareEvidence(copy, pin), 'mismatch');
  }
  const oldBytes = core.canonicalBytes(bundle);
  input.cases[0].seed.name = 'Eve';
  policy.missing = 'retain';
  report.cases.pop();
  proposals[0].mode = 'retain';
  supporting.witnesses.pop();
  assert.deepEqual(core.canonicalBytes(bundle), oldBytes);
  assert.equal(await core.compareEvidence(bundle, pin), 'match');
});

test('an independent bundle pin distinguishes proposal histories with identical report parity', async () => {
  const report = await core.audit(contract, adapter);
  const options = { policy: { missing: 'drop' }, proposals: [{ value: 'retain' }] };
  const original = await core.createEvidenceBundle(contract, report, options);
  const changed = await core.createEvidenceBundle(contract, report, { ...options, proposals: [{ value: 'drop' }] });
  const reportPin = {
    contractSha256: original.manifest.contractSha256,
    policySha256: original.manifest.policySha256,
    reportSha256: original.manifest.canonicalReportSha256,
  };
  const bundlePin = { ...reportPin, bundleSha256: hash(core.canonicalize(original.manifest)) };
  assert.equal(await core.compareEvidence(original, bundlePin), 'match');
  assert.equal(await core.compareEvidence(changed, reportPin), 'match');
  assert.equal(await core.compareEvidence(changed, bundlePin), 'mismatch');
});
