import { validateContract } from '@oldtab/core';
import type { AuditContract, JsonObject } from '@oldtab/core';
import orderDocument from './order-contract.json' with { type: 'json' };
import orderSuiteDocument from './order-suite.json' with { type: 'json' };
import billingSuiteDocument from './billing-suite.json' with { type: 'json' };

export { default as baselineOrderAdapter } from './baseline.js';
export { default as naiveDemoAdapter } from './naive.js';
export { default as repairedOrderAdapter } from './repaired.js';
export { createDemoAdapter } from './adapter.js';
export { baselinePolicy, naivePolicy, referencePolicy } from './policy.js';
export type { UpdatePolicy } from './policy.js';
export { saveOrderInstruction } from './order.js';

function freezeJson<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const member of Object.values(value)) freezeJson(member);
    Object.freeze(value);
  }
  return value;
}

export const orderContract = freezeJson(validateContract(orderDocument));
export const customOrderCaseId = 'Order-custom-omit';

export const suites = freezeJson({
  order: validateContract(orderSuiteDocument),
  billing: validateContract(billingSuiteDocument),
});

const allSuites = Object.values(suites);
export const bundledSuite = freezeJson(validateContract({
  domain: 'Old Tab',
  cases: allSuites.flatMap(({ domain, cases }) => cases.map((testCase) => ({ ...testCase, domain }))),
  exclusions: allSuites.flatMap(({ exclusions }) => exclusions),
  legacyDefaults: { v1: { ...suites.order.legacyDefaults?.v1, ...suites.billing.legacyDefaults?.v1 } },
}));

export function customOrderContract(input: string | JsonObject): AuditContract {
  const baseline = orderContract.cases[0]!;
  return {
    domain: orderContract.domain,
    cases: [{
      ...baseline, id: customOrderCaseId,
      seed: typeof input === 'string' ? { ...baseline.seed, deliveryInstructions: input } : input,
    }],
    exclusions: [],
  };
}

export { applyProposal, repairSchema, scriptedProposal, validateProposal } from './repair.js';
export type { RepairProposal } from './repair.js';
