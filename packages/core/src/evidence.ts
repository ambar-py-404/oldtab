import { audit, replay } from './index.js';
import { canonicalize, cloneJson, sha256 } from './json.js';
import type { JsonObject } from './json.js';
import type { AuditContract, AuditReport, CaseExecution, Witness } from './types.js';

export interface RecordedReport {
  readonly contractSha256: string;
  readonly policySha256: string;
  readonly reportSha256: string;
  readonly bundleSha256?: string;
}

interface BundleOptions {
  readonly policy: JsonObject;
  readonly caseId?: string;
  readonly proposals?: readonly unknown[];
  readonly supportingReports?: readonly AuditReport[];
}

async function checkReport(contract: AuditContract, report: AuditReport, caseId?: string) {
  const executions = report.cases.map((result) => {
    if (result.verdict === 'error' || !result.execution) throw new Error('Cannot bundle an incomplete report');
    return result.execution;
  });
  let current: CaseExecution;
  // Re-evaluate captured request and storage with the same independent oracle and ranking.
  const captured = {
    read() {
      const execution = executions.shift();
      if (!execution) throw new Error('Missing case execution');
      current = execution;
      return null;
    },
    serialize: () => current.request,
    apply: () => ({ status: current.status, record: current.after }),
  };
  const verified = caseId === undefined ? await audit(contract, captured) : await replay(contract, captured, caseId);
  if (verified.verdict === 'error' || executions.length
      || canonicalize(verified.cases) !== canonicalize(report.cases)
      || canonicalize(verified.counts) !== canonicalize(report.counts)) {
    throw new Error('Cannot bundle an incomplete report for this scope');
  }
  if (canonicalize(verified) !== canonicalize(report)) throw new Error('Evidence witness or report does not match its execution');
}

function snapshot<T>(value: T): T {
  return cloneJson(value) as T;
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareWitness(a: Witness, b: Witness): number {
  return compareText(a.payload.caseId, b.payload.caseId) || compareText(a.payload.invariantId, b.payload.invariantId);
}

/** Build an envelope whose digest covers the manifest, excluding the digest itself. */
export async function createEvidenceBundle(inputContract: AuditContract, inputReport: AuditReport, options: BundleOptions) {
  const { caseId } = options;
  const { contract, report, policy, proposals, supportingReports } = snapshot({
    contract: inputContract, report: inputReport, policy: options.policy,
    proposals: options.proposals ?? [], supportingReports: options.supportingReports ?? [],
  });
  await checkReport(contract, report, caseId);
  for (const supporting of supportingReports) await checkReport(contract, supporting, caseId);
  const contractSha256 = await sha256(contract);
  const reports = [report, ...supportingReports];
  const manifest = {
    formatVersion: 'oldtab-evidence/1',
    scope: caseId === undefined ? { suite: true as const } : { caseId },
    contractSha256,
    canonicalReportSha256: await sha256(report),
    policySha256: await sha256(policy),
    witnessSha256: reports.flatMap(({ witnesses }) => witnesses).sort(compareWitness).map(({ sha256 }) => sha256),
    proposalSha256: await Promise.all(proposals.map(sha256)),
    supportingReportSha256: await Promise.all(supportingReports.map(sha256)),
  } as const;
  return { manifest, bundleSha256: await sha256(manifest), contract, policy, report, proposals, supportingReports };
}

export type EvidenceBundle = Awaited<ReturnType<typeof createEvidenceBundle>>;

export async function compareEvidence(bundle?: EvidenceBundle, recorded?: RecordedReport) {
  if (!bundle) return 'incomplete';
  try {
    const pinned = recorded && snapshot(recorded);
    const original = snapshot(bundle);
    const { scope, contractSha256, policySha256, canonicalReportSha256 } = original.manifest;
    const verified = await createEvidenceBundle(original.contract, original.report, {
      policy: original.policy, proposals: original.proposals, supportingReports: original.supportingReports,
      ...('caseId' in scope ? { caseId: scope.caseId } : {}),
    });
    if (canonicalize(original) !== canonicalize(verified)) return 'mismatch';
    if (!pinned) return 'unrecorded';
    if (pinned.bundleSha256 !== undefined && verified.bundleSha256 !== pinned.bundleSha256) return 'mismatch';
    return contractSha256 === pinned.contractSha256 && policySha256 === pinned.policySha256
      && canonicalReportSha256 === pinned.reportSha256 ? 'match' : 'mismatch';
  } catch {
    return 'mismatch';
  }
}
