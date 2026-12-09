import { audit, canonicalize, replay, sha256 } from '@oldtab/core';
import type { AuditReport } from '@oldtab/core';
import {
  baselineOrderAdapter, customOrderCaseId, customOrderContract, naiveDemoAdapter,
  repairedOrderAdapter, saveOrderInstruction, suites,
} from '@oldtab/fixtures';
import type { WorkbenchCommand, WorkbenchResponse } from './protocol.js';

const adapters = { baseline: baselineOrderAdapter, naive: naiveDemoAdapter, repaired: repairedOrderAdapter };

function send(response: WorkbenchResponse): void {
  self.postMessage(response);
}

async function evidence(report: AuditReport) {
  return { report, canonical: canonicalize(report), digest: await sha256(report) };
}

self.addEventListener('message', async ({ data }: MessageEvent<WorkbenchCommand>) => {
  try {
    if (data.action === 'matrix') {
      const adapter = adapters[data.policy];
      const runs = await Promise.all(data.domains.map(async (domain) => ({
        domain, policy: data.policy, ...await evidence(await audit(suites[domain], adapter)),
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

    const report = await replay(customOrderContract(stored), adapters[data.policy], customOrderCaseId);
    send({ action: 'result', run: {
      policy: data.policy, instruction: stored, ...await evidence(report),
    } });
  } catch (error) {
    send({
      action: 'error', scope: data.action === 'matrix' ? 'matrix' : 'lab',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});
