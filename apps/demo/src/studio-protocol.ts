import type { ReportEvidence } from './protocol.js';
import type { AuditReport } from '@oldtab/core';
import type { RepairProposal, UpdatePolicy } from '@oldtab/fixtures';

export interface RecordedDigest {
  proposal: RepairProposal;
  proposalSha256: string;
  reportSha256: string;

}

export interface RecordedProposal extends RecordedDigest {
  model: string;
  effort: string;
  attempt: number;
}

export interface RepairCapture {
  baselineSha256: string;
  baselineReportSha256: string;
  control: RecordedDigest;
  contractSha256: string;
  accepted: RecordedProposal;
  naive?: RecordedProposal;
}

export interface StudioPolicy {
  policy: UpdatePolicy;
  origin: string;
  report: AuditReport;
  digest: string;
  recorded: boolean;
}

export type StudioResponse =
  | { state: 'complete'; baseline: StudioPolicy; naive: StudioPolicy; repair: StudioPolicy; evidence: ReportEvidence }
  | { state: 'error'; message: string };
