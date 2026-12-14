import { audit, replay } from '@oldtab/core';
import { recorded, reportEvidence } from './evidence-data.js';
import {
  baselineOrderAdapter, baselinePolicy, customOrderCaseId, customOrderContract, naiveDemoAdapter, naivePolicy, referencePolicy,
  repairedOrderAdapter, saveOrderInstruction, suites,
} from '@oldtab/fixtures';
import type { WorkbenchReply, WorkbenchRequest, WorkbenchResponse } from './protocol.js';

const adapters = { baseline: baselineOrderAdapter, naive: naiveDemoAdapter, repaired: repairedOrderAdapter };

const policies = { baseline: baselinePolicy, naive: naivePolicy, repaired: referencePolicy };

self.addEventListener('message', async ({ data: { id, command: data } }: MessageEvent<WorkbenchRequest>) => {
  const send = (response: WorkbenchResponse) => self.postMessage({ ...response, id } satisfies WorkbenchReply);
  try {
    if (data.action === 'matrix') {
      const adapter = adapters[data.policy];
      const runs = await Promise.all(data.domains.map(async (domain) => ({
        domain, ...await reportEvidence(suites[domain], await audit(suites[domain], adapter), {
          name: data.policy, policy: policies[data.policy], pin: recorded.matrix[domain][data.policy],
        }), policy: data.policy,
      })));
      send({ action: 'matrix-result', runs });
      return;
    }

    if (data.action === 'save') {
      const record = saveOrderInstruction(data.record, data.instruction);
      send({ action: 'saved', record });
      return;
    }

    const contract = customOrderContract(data.record);
    const report = await replay(contract, adapters[data.policy], customOrderCaseId);
    const evidence = await reportEvidence(contract, report, {
      name: data.policy, policy: policies[data.policy], caseId: customOrderCaseId,
    });
    send({ action: 'result', run: {
      ...evidence, policy: data.policy,
    } });
  } catch (error) {
    send({
      action: 'error', scope: data.action === 'matrix' ? 'matrix' : 'lab',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});
