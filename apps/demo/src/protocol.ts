import type { AuditReport, JsonObject, RecordedReport, compareEvidence } from '@oldtab/core';

export const domainNames = { order: 'E-commerce Order', billing: 'User Billing Profile' } as const;
export const policyNames = {
  baseline: 'Baseline', naive: 'Naive empty-value trap', repaired: 'Verified reference',
} as const;

export type Domain = keyof typeof domainNames;
export type Policy = keyof typeof policyNames;
type LabPolicy = Exclude<Policy, 'naive'>;

export type WorkbenchCommand =
  | { action: 'save'; record: JsonObject; instruction: string }
  | { action: 'replay'; policy: LabPolicy; record: JsonObject }
  | { action: 'matrix'; domains: readonly Domain[]; policy: Policy };

export interface VaultEvidence {
  bundle: string;
  bundleSha256: string;
  fileSha256: string;
  snippet: string;
  recorded: (RecordedReport & { revision: string }) | null;
  parity: Awaited<ReturnType<typeof compareEvidence>>;
  scope: 'Frozen suite' | 'Custom one-case replay' | 'Custom sandbox';
  witnessCount: number;
  proposalCount: number;
}

export interface ReportEvidence {
  policy: Policy | 'custom';
  report: AuditReport;
  canonical: string;
  digest: string;
  evidence: VaultEvidence | null;
}

export interface LabRun extends ReportEvidence {
  policy: LabPolicy;
}

export interface MatrixRun extends ReportEvidence {
  policy: Policy;
  domain: Domain;
}

export type WorkbenchResponse =
  | { action: 'saved'; record: JsonObject }
  | { action: 'result'; run: LabRun }
  | { action: 'matrix-result'; runs: MatrixRun[] }
  | { action: 'error'; scope: 'lab' | 'matrix'; message: string };

export interface WorkbenchRequest {
  id: number;
  command: WorkbenchCommand;
}

export type WorkbenchReply = WorkbenchResponse & { id: number };
