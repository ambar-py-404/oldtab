import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audit, replay, sha256 } from '@oldtab/core';
import goldens from './skew-goldens.json' with { type: 'json' };
import * as fixtures from '../dist/index.js';
import baseline from '../dist/baseline.js';
import repaired from '../dist/repaired.js';

const policies = () => ({ baseline, naive: fixtures.naiveDemoAdapter, repaired });
const expectedCounts = {
  baseline: { enumerated: 15, executed: 10, passed: 7, failed: 3, errors: 0, excluded: 5 },
  naive: { enumerated: 15, executed: 10, passed: 8, failed: 2, errors: 0, excluded: 5 },
  repaired: { enumerated: 15, executed: 10, passed: 10, failed: 0, errors: 0, excluded: 5 },
};

for (const [domain, golden] of Object.entries(goldens)) {
  test(domain + ' has exact hand-checked minimum witnesses, including independent SHA-256 pins', async () => {
    const contract = fixtures.suites[domain];
    assert.equal(await sha256(contract), golden.contractSha256);
    for (const [policy, adapter] of Object.entries(policies())) {
      const report = await audit(contract, adapter);
      assert.deepEqual(report.counts, expectedCounts[policy]);
      const rows = golden.rows.filter((row) => row.policy === policy);
      assert.deepEqual(report.witnesses.map((w) => w.payload.caseId).sort(),
        rows.map((row) => row.witness.payload.caseId).sort());
      for (const { witness, expectedRecord } of rows) {
        const actual = report.witnesses.find(({ payload }) => payload.caseId === witness.payload.caseId);
        assert.deepEqual(actual, witness);
        assert.equal(await sha256(actual.payload), witness.sha256);
        assert.deepEqual(report.cases.find((result) => result.caseId === witness.payload.caseId).execution.expectedRecord, expectedRecord);
        const replayed = await replay(contract, adapter, witness.payload.caseId);
        assert.deepEqual(replayed.smallest.overall, witness);
        if (!witness.payload.caseId.endsWith('-clear-null')) {
          assert.deepEqual(report.smallest.byClass[witness.payload.failureClass], witness);
        }
      }
    }
  });

  test(domain + ' runs fresh controls, an explicit legacy-value write and a separate no-op', async () => {
    const contract = fixtures.suites[domain];
    const auditResult = await audit(contract, baseline);
    const name = contract.domain;
    const defaultWitness = golden.rows[2].witness.payload;
    const preference = defaultWitness.pointer.slice(1);
    const choice = defaultWitness.request.body[preference];
    const omission = golden.rows[0].witness.payload;
    const nested = golden.rows[1].witness.payload;
    const nameField = omission.edit[0].path.slice(1);
    const addressField = nested.pointer.split('/')[1];
    assert.deepEqual(baseline.read(omission.before, 'v1').fields, { [nameField]: 'Ada' });
    assert.deepEqual(baseline.read(nested.before, 'v1').fields, { [addressField]: { street: 'Oak' } });
    assert.deepEqual(baseline.read(nested.before, 'v2').fields, nested.before);
    assert.equal(baseline.read(defaultWitness.before, 'v1').fields[preference], choice);
    for (const [index, kind] of ['omit', 'nested', 'default'].entries()) {
      const fresh = auditResult.cases.find((result) => result.caseId === name + '-' + kind + '-fresh');
      assert.equal(fresh.verdict, 'pass');
      assert.equal(fresh.execution.request.headers['x-client-version'], 'v2');
      assert.deepEqual(fresh.execution.after, golden.rows[index].expectedRecord);
      if (kind === 'default') assert.equal(Object.hasOwn(fresh.execution.request.body, preference), false);
    }
    const explicit = auditResult.cases.find((result) => result.caseId === name + '-default-explicit');
    assert.equal(explicit.verdict, 'pass');
    assert.deepEqual(explicit.execution.request.body, { [preference]: choice });
    assert.notEqual(explicit.execution.before[preference], choice);
    assert.equal(explicit.execution.after[preference], choice);
    const noop = auditResult.cases.find((result) => result.caseId === name + '-default-noop');
    assert.equal(noop.verdict, 'pass');
    assert.deepEqual(noop.execution.request.body, { [preference]: choice });
    assert.deepEqual(noop.execution.before, noop.execution.after);
    assert.equal(Object.isFrozen(contract.cases[0].seed), true);
    assert.equal(auditResult.exclusions.every(({ reason }) => reason.startsWith('v1 cannot')), true);
  });

  test(domain + ' separates ignored writes, HTTP rejection, broad overwrites, and execution errors', async () => {
    const contract = fixtures.suites[domain];
    const omission = golden.rows[0].witness.payload;
    const caseId = omission.caseId.replace('-omit', '-omit-fresh');
    const changed = omission.edit[0].path;
    const ignored = await replay(contract, {
      ...baseline, apply: ({ record }) => ({ status: 200, record }),
    }, caseId);
    assert.deepEqual(ignored.witnesses.map(({ payload }) => [payload.invariantId, payload.failureClass]), [
      ['intended-write:' + changed, 'unclassified'],
    ]);
    const rejected = await replay(contract, {
      ...baseline, apply: ({ record }) => ({ status: 409, record }),
    }, caseId);
    assert.equal(rejected.verdict, 'fail');
    assert.equal(rejected.counts.errors, 0);
    assert.deepEqual(rejected.witnesses.map(({ payload }) => payload.invariantId), ['intended-write:' + changed, 'status']);
    assert.deepEqual(rejected.witnesses.find(({ payload }) => payload.invariantId === 'status').payload.actual,
      { present: true, value: 409 });
    const broad = await replay(contract, {
      ...baseline, apply: ({ request, record }) => ({
        status: 200, record: { ...record, ...request.body, [omission.pointer.slice(1)]: 'overwritten', extra: true },
      }),
    }, caseId);
    assert.deepEqual(broad.witnesses.map(({ payload }) => payload.invariantId).sort(), [
      'preserve:' + omission.pointer, 'preserve:/extra',
    ].sort());
    assert.equal(broad.witnesses.every(({ payload }) => payload.failureClass === 'unclassified'), true);
    const crashed = await replay(contract, {
      ...baseline, apply: () => Promise.reject(new Error('Storage is offline')),
    }, caseId);
    assert.equal(crashed.verdict, 'error');
    assert.equal(crashed.counts.errors, 1);
    assert.deepEqual(crashed.witnesses, []);
  });
}

test('the bundled adapter runs both domains end to end and labels each witness with its domain', async () => {
  const counts = (policy) => Object.fromEntries(Object.entries(expectedCounts[policy]).map(([key, n]) => [key, 2 * n]));
  const contract = fixtures.bundledSuite;
  for (const [policy, adapter] of Object.entries(policies())) {
    const result = await audit(contract, adapter);
    assert.deepEqual(result.counts, counts(policy));
    for (const witness of result.witnesses) {
      assert.equal(witness.payload.domain, witness.payload.caseId.split('-')[0]);
      assert.equal(witness.payload.contractSha256, result.contractSha256);
    }
  }
});
