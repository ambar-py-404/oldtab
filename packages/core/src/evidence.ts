import { canonicalize, sha256 } from './json.js';
import type { JsonObject } from './json.js';
import type { AuditContract, AuditReport, Witness } from './types.js';

export interface RecordedReport {
  readonly contractSha256: string;
  readonly policySha256: string;
  readonly reportSha256: string;
}

interface BundleOptions {
  readonly policy: JsonObject;
  readonly caseId?: string;
  readonly proposals?: readonly unknown[];
  readonly supportingReports?: readonly AuditReport[];
}

async function checkReport(contract: AuditContract, contractSha256: string, report: AuditReport, caseId?: string) {
  const cases = contract.cases.filter((testCase) => caseId === undefined || testCase.id === caseId);
  const exclusions = caseId === undefined ? contract.exclusions : [];
  const { counts } = report;
  const failed = report.cases.filter(({ verdict }) => verdict === 'fail').length;
  if (!cases.length || report.formatVersion !== 'oldtab-report/1' || report.domain !== contract.domain
      || report.contractSha256 !== contractSha256 || report.verdict !== (failed ? 'fail' : 'pass')
      || counts.errors !== 0 || report.cases.some(({ verdict }) => verdict !== 'pass' && verdict !== 'fail')
      || counts.executed !== cases.length || counts.failed !== failed || counts.passed !== cases.length - failed
      || counts.excluded !== exclusions.length || counts.enumerated !== cases.length + exclusions.length
      || canonicalize(report.exclusions) !== canonicalize(exclusions)
      || canonicalize(report.cases.map(({ caseId }) => caseId)) !== canonicalize(cases.map(({ id }) => id))) {
    throw new Error('Cannot bundle an incomplete report for this scope');
  }

  const caseIds = new Set(report.cases.filter(({ verdict }) => verdict === 'fail').map(({ caseId }) => caseId));
  const witnessed = new Set<string>();
  for (const witness of report.witnesses) {
    if (!caseIds.has(witness.payload.caseId) || witness.payload.contractSha256 !== contractSha256
        || await sha256(witness.payload) !== witness.sha256) throw new Error('Evidence witness does not match its report');
    witnessed.add(witness.payload.caseId);
  }
  if (witnessed.size !== failed) throw new Error('Evidence report has a missing witness');
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareWitness(a: Witness, b: Witness): number {
  return compareText(a.payload.caseId, b.payload.caseId) || compareText(a.payload.invariantId, b.payload.invariantId);
}

/** Build an envelope whose digest covers the manifest, excluding the digest itself. */
export async function createEvidenceBundle(contract: AuditContract, report: AuditReport, options: BundleOptions) {
  const { policy, caseId, proposals = [], supportingReports = [] } = options;
  const contractSha256 = await sha256(contract);
  await checkReport(contract, contractSha256, report, caseId);
  for (const supporting of supportingReports) await checkReport(contract, contractSha256, supporting, caseId);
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

export function compareEvidence(bundle?: EvidenceBundle, recorded?: RecordedReport) {
  if (!bundle) return 'incomplete';
  if (!recorded) return 'unrecorded';
  const { contractSha256, policySha256, canonicalReportSha256 } = bundle.manifest;
  return contractSha256 === recorded.contractSha256 && policySha256 === recorded.policySha256
    && canonicalReportSha256 === recorded.reportSha256 ? 'match' : 'mismatch';
}
