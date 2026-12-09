import { canonicalize, replay, sha256 } from '@oldtab/core';
import {
  baselineOrderAdapter, customOrderCaseId, customOrderContract, repairedOrderAdapter, saveOrderInstruction,
} from '@oldtab/fixtures';
import type { LabCommand, LabResponse } from './protocol.js';

function send(response: LabResponse): void {
  self.postMessage(response);
}

self.addEventListener('message', async ({ data }: MessageEvent<LabCommand>) => {
  try {
    const stored = data.action === 'replay' && data.policy === 'repaired'
      ? data.instruction
      : saveOrderInstruction(data.previous, data.instruction).deliveryInstructions;
    if (typeof stored !== 'string') throw new Error('The Order did not store the instruction');
    if (data.action === 'save') {
      send({ action: 'saved', instruction: stored });
      return;
    }

    const adapter = data.policy === 'baseline' ? baselineOrderAdapter : repairedOrderAdapter;
    const contract = customOrderContract(stored);
    const report = await replay(contract, adapter, customOrderCaseId);
    send({ action: 'result', run: {
      policy: data.policy, instruction: stored, report, canonical: canonicalize(report), digest: await sha256(report),
    } });
  } catch (error) {
    send({ action: 'error', message: error instanceof Error ? error.message : String(error) });
  }
});
