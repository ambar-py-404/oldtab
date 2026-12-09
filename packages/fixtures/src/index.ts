import { validateContract } from '@oldtab/core';
import type { AuditContract } from '@oldtab/core';
import orderDocument from './order-contract.json' with { type: 'json' };

export { default as baselineOrderAdapter } from './baseline.js';
export { default as repairedOrderAdapter } from './repaired.js';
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

export function customOrderContract(instruction: string): AuditContract {
  const baseline = orderContract.cases[0]!;
  return {
    domain: orderContract.domain,
    cases: [{
      ...baseline, id: customOrderCaseId, seed: { ...baseline.seed, deliveryInstructions: instruction },
    }],
    exclusions: [],
  };
}
