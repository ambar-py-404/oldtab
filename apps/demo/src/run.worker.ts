import { audit, replay } from '@oldtab/core';
import { recorded, reportEvidence } from './evidence-data.js';
import {
  baselineOrderAdapter, baselinePolicy, customOrderCaseId, customOrderContract, naiveDemoAdapter, naivePolicy, referencePolicy,
  repairedOrderAdapter, saveOrderInstruction, suites,
} from '@oldtab/fixtures';
import type { WorkbenchCommand, WorkbenchResponse } from './protocol.js';

const adapters = { baseline: baselineOrderAdapter, naive: naiveDemoAdapter, repaired: repairedOrderAdapter };

function send(response: WorkbenchResponse): void {
  self.postMessage(response);
}

const policies = { baseline: baselinePolicy, naive: naivePolicy, repaired: referencePolicy };

self.addEventListener('message', async ({ data }: MessageEvent<WorkbenchCommand>) => {
  try {
    if (data.action === 'matrix') {
      const adapter = adapters[data.policy];
      const runs = await Promise.all(data.domains.map(async (domain) => ({
        domain, ...await reportEvidence(suites[domain], await audit(suites[domain], adapter), {
          name: data.policy, policy: policies[data.policy], pin: recorded.matrix[domain][data.policy],
        }),
      })));
      send({ action: 'matrix-result', runs });
      return;
    }

    const stored = data.action === 'replay' && data.policy === 'repaired'
      ? data.instruction
      : saveOrderInstruction(data.previous, data.instruction).deliveryInstructions;
    if (typeof stored !== 'string') throw new Error('The Order did not store the instruction');
    if (data.action === 'save') {
      send({ action: 'saved', instruction: stored });
      return;
    }

    const contract = customOrderContract(stored);
    const report = await replay(contract, adapters[data.policy], customOrderCaseId);
    const evidence = await reportEvidence(contract, report, {
      name: data.policy, policy: policies[data.policy], caseId: customOrderCaseId,
    });
    send({ action: 'result', run: {
      ...evidence, policy: data.policy, instruction: stored,
    } });
  } catch (error) {
    send({
      action: 'error', scope: data.action === 'matrix' ? 'matrix' : 'lab',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});
