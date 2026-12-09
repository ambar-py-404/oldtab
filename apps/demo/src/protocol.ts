import type { AuditReport } from '@oldtab/core';

export type Policy = 'baseline' | 'repaired';

export type LabCommand =
  | { action: 'save'; previous: string; instruction: string }
  | { action: 'replay'; policy: Policy; previous: string; instruction: string };

export interface LabRun {
  policy: Policy;
  instruction: string;
  report: AuditReport;
  canonical: string;
  digest: string;
}

export type LabResponse =
  | { action: 'saved'; instruction: string }
  | { action: 'result'; run: LabRun }
  | { action: 'error'; message: string };
