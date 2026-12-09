import type { AuditReport } from '@oldtab/core';

export const domainNames = { order: 'E-commerce Order', billing: 'User Billing Profile' } as const;
export const policyNames = {
  baseline: 'Baseline', naive: 'Naive empty-value trap', repaired: 'Verified reference',
} as const;

export type Domain = keyof typeof domainNames;
export type Policy = keyof typeof policyNames;
type LabPolicy = Exclude<Policy, 'naive'>;

export type WorkbenchCommand =
  | { action: 'save'; previous: string; instruction: string }
  | { action: 'replay'; policy: LabPolicy; previous: string; instruction: string }
  | { action: 'matrix'; domains: readonly Domain[]; policy: Policy };

export interface ReportEvidence {
  policy: Policy;
  report: AuditReport;
  canonical: string;
  digest: string;
}

export interface LabRun extends ReportEvidence {
  policy: LabPolicy;
  instruction: string;
}

export interface MatrixRun extends ReportEvidence {
  domain: Domain;
}

export type WorkbenchResponse =
  | { action: 'saved'; instruction: string }
  | { action: 'result'; run: LabRun }
  | { action: 'matrix-result'; runs: MatrixRun[] }
  | { action: 'error'; scope: 'lab' | 'matrix'; message: string };
