import { recorded, reportEvidence } from './evidence-data.js';
import { audit, sha256 } from '@oldtab/core';
import { applyProposal, baselinePolicy, bundledSuite, createDemoAdapter, scriptedProposal } from '@oldtab/fixtures';
import type { RepairProposal, UpdatePolicy } from '@oldtab/fixtures';
import { repairCapture } from './repair-capture.js';
import type { RecordedDigest, RecordedProposal, RepairCapture, StudioPolicy, StudioResponse } from './studio-protocol.js';

async function verify(capture: RepairCapture | null): Promise<StudioResponse> {
  const [baselineSha256, contractSha256] = await Promise.all([sha256(baselinePolicy), sha256(bundledSuite)]);
  if (capture && (capture.baselineSha256 !== baselineSha256 || capture.contractSha256 !== contractSha256)) {
    throw new Error('Recorded capture does not match the frozen baseline and contract');
  }

  async function run(policy: UpdatePolicy, origin: string, recordedReportSha256?: string): Promise<StudioPolicy> {
    const report = await audit(bundledSuite, createDemoAdapter(policy));
    const digest = await sha256(report);
    if (report.counts.executed !== bundledSuite.cases.length || report.counts.errors || report.verdict === 'error') {
      throw new Error('The verifier did not complete the frozen suite');
    }
    return { policy, origin, report, digest, recorded: recordedReportSha256 === digest };
  }

  async function candidate(fallback: RepairProposal, origin: string, recorded?: RecordedDigest) {
    const proposal = recorded?.proposal ?? fallback;
    if (recorded && await sha256(proposal) !== recorded.proposalSha256) throw new Error('Recorded proposal digest mismatch');
    return run(applyProposal(baselinePolicy, proposal, baselineSha256), origin, recorded?.reportSha256);
  }

  function modelOrigin(attempt: RecordedProposal) {
    return 'Codex · ' + attempt.model + ' · ' + attempt.effort + ' · attempt ' + attempt.attempt;
  }

  const [baseline, naive, repair] = await Promise.all([
    run(baselinePolicy, 'Frozen baseline', capture?.baselineReportSha256),
    candidate(scriptedProposal(baselineSha256, 'naive'),
      capture?.naive ? modelOrigin(capture.naive) : 'Scripted negative control', capture?.naive ?? capture?.control),
    candidate(scriptedProposal(baselineSha256, 'reference'),
      capture ? modelOrigin(capture.accepted) : 'Scripted reference', capture?.accepted),
  ]);
  if (baseline.report.verdict !== 'fail' || !naive.report.smallest.byClass['deliberate-clear']
      || repair.report.verdict !== 'pass' || repair.report.counts.failed) throw new Error('Policy results differ from the expected acceptance outcomes');
  const evidence = await reportEvidence(bundledSuite, repair.report, {
    name: 'repaired',
    policy: repair.policy,
    supportingReports: [baseline.report, naive.report],
    proposals: capture ? [capture.accepted.proposal] : [],
    ...(capture ? { pin: recorded.studio, supportingMatch: baseline.recorded && naive.recorded && repair.recorded } : {}),
  });
  return { state: 'complete', baseline, naive, repair, evidence };
}

self.addEventListener('message', async () => {
  try { self.postMessage(await verify(repairCapture)); }
  catch (error) {
    self.postMessage({
      state: 'error', message: error instanceof Error ? error.message : String(error),
    } satisfies StudioResponse);
  }
});
