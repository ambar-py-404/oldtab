import { canonicalize, compareEvidence, createEvidenceBundle, sha256 } from '@oldtab/core';
import type { AuditContract, AuditReport, EvidenceBundle, JsonObject, RecordedReport } from '@oldtab/core';
import { baselinePolicy, referencePolicy } from '@oldtab/fixtures';
import type { UpdatePolicy } from '@oldtab/fixtures';
import pins from '../../../docs/evidence/slice-4/cli-digests.json' with { type: 'json' };
import type { Policy, ReportEvidence } from './protocol.js';

export const recorded = pins;

function regressionSnippet(bundle: EvidenceBundle, repaired: UpdatePolicy, offending: Policy): string {
  const source = bundle.supportingReports[0] ?? bundle.report;
  const id = source.smallest.overall?.payload.caseId ?? source.cases[0]!.caseId;
  const testCase = bundle.contract.cases.find((entry) => entry.id === id)!;
  const result = source.cases.find((entry) => entry.caseId === id);
  if (!result || result.verdict === 'error') throw new Error('Regression evidence lacks an executed case');
  const sample = { ...bundle.contract, cases: [testCase], exclusions: [] };
  const literal = (value: unknown) => JSON.stringify(canonicalize(value));
  return [
    "import assert from 'node:assert/strict';",
    "import { test } from 'node:test';",
    "import { replay } from '@oldtab/core';",
    "import { createDemoAdapter } from '@oldtab/fixtures';",
    '',
    'const contract = JSON.parse(' + literal(sample) + ');',
    'const policies = { baseline: JSON.parse(' + literal(offending === 'baseline' ? bundle.policy : baselinePolicy)
      + '), repaired: JSON.parse(' + literal(repaired) + ') };',
    ...(offending === 'naive' ? ['policies.naive = JSON.parse(' + literal(bundle.policy) + ');'] : []),
    'const selector = process.env.OLDTAB_TEST_POLICY ?? "repaired";',
    'if (!Object.hasOwn(policies, selector)) throw new Error("Unknown OLDTAB_TEST_POLICY: " + selector);',
    'const policy = policies[selector];',
    'const expected = JSON.parse(' + literal(result.execution.expectedRecord) + ');',
    '',
    'test(' + JSON.stringify(id + ' preserves the expected storage') + ', async () => {',
    '  const report = await replay(contract, createDemoAdapter(policy), ' + JSON.stringify(id) + ');',
    '  const result = report.cases[0];',
    '  assert.ok(result && result.verdict !== \'error\', \'Replay must complete\');',
    '  assert.deepEqual(result.execution.after, expected);',
    '  assert.equal(result.verdict, "pass");',
    '});',
    '',
  ].join('\n');
}

interface ReportOptions {
  caseId?: string;
  pin?: RecordedReport;
  supportingReports?: readonly AuditReport[];
  proposals?: readonly unknown[];
  supportingMatch?: boolean;
}

export async function reportEvidence(contract: AuditContract, report: AuditReport, options: ReportOptions & (
  | { policy: UpdatePolicy; name: Policy }
  | { policy: JsonObject; name: 'custom'; snippet: string; scope: 'Custom sandbox' }
)): Promise<ReportEvidence> {
  const canonical = canonicalize(report);
  const digest = await sha256(report);
  const common = { policy: options.name, report, digest, canonical };
  if (report.verdict === 'error') return { ...common, evidence: null };
  const bundle = await createEvidenceBundle(contract, report, {
    policy: { ...options.policy },
    ...(options.caseId === undefined ? {} : { caseId: options.caseId }),
    proposals: options.proposals ?? [],
    supportingReports: options.supportingReports ?? [],
  });
  const parity = options.supportingMatch === false ? 'mismatch' : await compareEvidence(bundle, options.pin);
  return {
    ...common,
    evidence: {
      bundle: canonicalize(bundle),
      bundleSha256: bundle.bundleSha256,
      fileSha256: await sha256(bundle),
      snippet: options.name === 'custom' ? options.snippet : regressionSnippet(bundle, options.name === 'repaired' ? options.policy : referencePolicy, options.name),
      recorded: options.pin ? { ...options.pin, revision: pins.fixtureRevision } : null,
      parity,
      witnessCount: bundle.manifest.witnessSha256.length,
      proposalCount: bundle.manifest.proposalSha256.length,
      scope: options.name === 'custom' ? options.scope : options.caseId === undefined ? 'Frozen suite' : 'Custom one-case replay',
    },
  };
}
