
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as core from '../../core/dist/index.js';
import * as fixtures from '../dist/index.js';

test('the Order golden fails with a real 200 and passes with the same request after repair', async () => {
  const baseline = await core.audit(fixtures.orderContract, fixtures.baselineOrderAdapter);
  const repaired = await core.audit(fixtures.orderContract, fixtures.repairedOrderAdapter);
  assert.deepEqual(baseline.counts, { enumerated: 2, executed: 2, passed: 1, failed: 1, errors: 0, excluded: 0 });
  assert.equal(repaired.verdict, 'pass');
  const witness = baseline.smallest.byClass.omission.payload;
  assert.equal(witness.caseId, 'Order-omit');
  assert.deepEqual(witness.request, { method: 'PUT', path: '/orders/1', headers: { 'content-type': 'application/json', 'x-client-version': 'v1' }, body: { recipient: 'Bea' } });
  assert.deepEqual(witness.before, { recipient: 'Ada', deliveryInstructions: 'Use side door' });
  assert.deepEqual(witness.after, { recipient: 'Bea' });
  assert.equal(witness.status, 200);
  assert.deepEqual(repaired.cases[0].execution.request, witness.request);
  assert.deepEqual(repaired.cases[0].execution.after, { recipient: 'Bea', deliveryInstructions: 'Use side door' });
  assert.equal(repaired.contractSha256, baseline.contractSha256);
});

test('custom Unicode replays have one case and explicit empty writes survive', async () => {
  const note = '北口へ 🪴';
  const input = fixtures.customOrderContract(note);
  const [testCase] = input.cases;
  const before = await core.replay(input, fixtures.baselineOrderAdapter, testCase.id);
  const after = await core.replay(input, fixtures.repairedOrderAdapter, testCase.id);
  assert.equal(before.smallest.overall.payload.before.deliveryInstructions, note);
  assert.equal(after.cases[0].execution.after.deliveryInstructions, note);
  assert.equal(after.counts.executed, 1);
  assert.equal(fixtures.saveOrderInstruction(note, '').deliveryInstructions, '');
});
