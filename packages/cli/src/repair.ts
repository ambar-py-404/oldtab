import { mkdir, open, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { audit, canonicalize, parseJson, sha256, validateAdapter } from '@oldtab/core';
import type { AuditContract, AuditReport, OldTabAdapter, Witness } from '@oldtab/core';
import { applyProposal, bundledSuite, repairSchema, scriptedProposal, validateProposal } from '@oldtab/fixtures';
import type { UpdatePolicy } from '@oldtab/fixtures';
import { liveProposer, propose } from './codex.js';
import type { Proposer } from './codex.js';

// The reviewed baseline captured in docs/evidence/slice-3/baseline.json.
const frozenBaselineSha256 = 'f6980641848e880edcca9c9301e6f59f0aabae8c2e5e2a8144835a52093a664e';

interface Attempt {
  attempt: number;
  origin: Proposer['origin'];
  outcome: 'rejected' | 'accepted' | 'tooling-error';
  proposalSha256?: string;
  reportSha256?: string;
  witnessSha256?: string;
}

async function readCandidate(path: string): Promise<Buffer> {
  const handle = await open(path, 'r');
  try {
    const limit = 65536;
    const buffer = Buffer.alloc(limit + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read({ buffer, offset, length: buffer.length - offset });
      if (bytesRead === 0) return buffer.subarray(0, offset);
      offset += bytesRead;
    }
    throw new TypeError('Repair JSON exceeded the proposal size limit');
  } finally {
    await handle.close();
  }
}

export async function runRepair(
  contract: AuditContract, adapter: OldTabAdapter, module: Record<string, unknown>, out: string,
  proposer = liveProposer(),
): Promise<number> {
  const contractSha256 = await sha256(contract);
  if (contractSha256 !== await sha256(bundledSuite)) throw new TypeError('Repair requires the complete frozen Order and Billing contract');
  const factory = module.createAdapter as ((policy: UpdatePolicy) => unknown) | undefined;
  if (typeof factory !== 'function') throw new TypeError('A repair adapter must export createAdapter and baselinePolicy');
  const baselineJson = canonicalize(module.baselinePolicy);
  const baseline = Object.freeze(parseJson(baselineJson)) as unknown as UpdatePolicy;
  const baselineSha256 = await sha256(baseline);
  if (baselineSha256 !== frozenBaselineSha256) throw new TypeError('Repair requires the frozen baseline policy');
  const baselineFields = scriptedProposal(baselineSha256, 'naive').ops;
  validateProposal({
    schemaVersion: 'oldtab-repair/1', baselineSha256,
    ops: baselineFields.map(({ path }) => ({ op: 'replace', path, value: baseline[path.slice(1) as keyof UpdatePolicy] })),
  }, baselineSha256);
  if (Object.keys(baseline).length !== baselineFields.length) throw new TypeError('Invalid baseline policy fields');

  const output = resolve(out);
  await mkdir(output);
  const save = async (name: string, payload: unknown) => {
    const temporary = join(output, name + '.tmp');
    await writeFile(temporary, canonicalize(payload), 'utf8');
    await rename(temporary, join(output, name));
  };
  const attempts: Attempt[] = [];
  const provenance: {
    sandbox: string; timeoutMs: number; attemptBudget: number;
    attempts: { attempt: number; model: string; effort: string; usage: Record<string, number> | null }[];
  } = { sandbox: 'read-only', timeoutMs: proposer.timeoutMs, attemptBudget: 3, attempts: [] };
  const witnesses: Witness[] = [];
  let lastReportSha256: string | null = null;
  let baselineReportSha256: string | null = null;
  let scriptedReportSha256: string | null = null;
  const persist = async (state: 'accepted' | 'exhausted' | 'incomplete') => {
    const manifest = {
      formatVersion: 'oldtab-bundle/1', contractSha256, baselineSha256,
      baselineReportSha256, scriptedReportSha256, canonicalReportSha256: lastReportSha256,
      witnessSha256: [...witnesses].sort((a, b) => {
        for (const key of ['caseId', 'invariantId'] as const) {
          if (a.payload[key] < b.payload[key]) return -1;
          if (a.payload[key] > b.payload[key]) return 1;
        }
        return 0;
      }).map(({ sha256 }) => sha256),
      proposalSha256: attempts.flatMap(({ proposalSha256 }) => proposalSha256 ? [proposalSha256] : []),
    };
    await save('provenance.json', provenance);
    await save('bundle.json', { state, attempts, manifest, bundleSha256: await sha256(manifest) });
  };
  await persist('incomplete');

  const auditPolicy = async (policy: UpdatePolicy) => {
    const candidate = factory(policy);
    validateAdapter(candidate);
    return audit(contract, candidate);
  };
  const recordReport = async (file: string, report: AuditReport) => {
    await save(file, report);
    witnesses.push(...report.witnesses);
    return sha256(report);
  };
  const requireComplete = (report: AuditReport) => {
    const { counts } = report;
    if (report.contractSha256 !== contractSha256 || report.verdict === 'error' || counts.errors
        || counts.executed !== contract.cases.length || counts.excluded !== contract.exclusions.length
        || counts.passed + counts.failed !== counts.executed) throw new Error('Verification did not complete the frozen suite');
  };

  await save('baseline.json', baseline);
  await save('contract.json', contract);
  await save('proposal-schema.json', repairSchema);
  const baselineReport = await audit(contract, adapter);
  baselineReportSha256 = await recordReport('baseline-report.json', baselineReport);
  requireComplete(baselineReport);
  const reconstructed = await auditPolicy(baseline);
  if (canonicalize(reconstructed) !== canonicalize(baselineReport)) {
    throw new Error('Default adapter and factory baseline reports differ');
  }

  const control = scriptedProposal(baselineSha256, 'naive');
  await save('scripted-control-proposal.json', { origin: 'scripted-negative-control', proposal: control, proposalSha256: await sha256(control) });
  const controlReport = await auditPolicy(applyProposal(baseline, control, baselineSha256));
  scriptedReportSha256 = await recordReport('scripted-control-report.json', controlReport);
  requireComplete(controlReport);
  const clearWitness = controlReport.smallest.byClass['deliberate-clear'];
  if (!clearWitness) throw new Error('The scripted negative control did not reproduce a deliberate clear');
  await save('scripted-control-witness.json', clearWitness);
  await persist('incomplete');

  let counterexample = baselineReport.smallest.overall;
  let rejectedClear: Witness | null = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const label = 'attempt-' + attempt;
    const entry: Attempt = { attempt, origin: proposer.origin, outcome: 'tooling-error' };
    const settings = { attempt, model: attempt === 3 ? 'gpt-6.2-astra' : 'gpt-6.2-sol',
      effort: attempt === 3 ? 'high' : 'medium', usage: null as Record<string, number> | null };
    attempts.push(entry);
    provenance.attempts.push(settings);
    await persist('incomplete');
    const instruction = {
      task: 'Propose the smallest policy patch for the synthetic Order and Billing Profile version-skew suite. Output only schema-conforming JSON. Do not run tools or edit files. Preserve every intended write, including explicit empty strings and null on v2.',
      allowed: { '/missing': ['drop', 'retain'], '/objects': ['replace', 'mergeLeaves'], '/legacyDefaults': ['apply', 'skipImplicit'], '/explicitEmpty': ['ignore', 'write'] },
      semantics: 'retain preserves omitted top-level storage. mergeLeaves preserves untouched nested fields. skipImplicit suppresses synthesized v1 defaults only. write honors explicit v2 empties. All operations start from the original baseline.',
      attempt, baseline, baselineSha256, contractSha256, counterexample, rejectedClear,
      initialFailures: baselineReport.witnesses,
    };
    try {
      await save(label + '-input.json', instruction);
      const candidatePath = join(output, label + '-candidate.raw');
      settings.usage = await propose(proposer, settings, output, join(output, 'proposal-schema.json'), candidatePath, canonicalize(instruction));
      const bytes = await readCandidate(candidatePath);
      const proposal = validateProposal(parseJson(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)), baselineSha256);
      entry.proposalSha256 = await sha256(proposal);
      await save(label + '-proposal.json', proposal);
      const report = await auditPolicy(applyProposal(baseline, proposal, baselineSha256));
      entry.reportSha256 = lastReportSha256 = await recordReport(label + '-report.json', report);
      requireComplete(report);
      if (report.verdict === 'pass' && report.counts.failed === 0) {
        await save('accepted-patch.json', proposal);
        entry.outcome = 'accepted';
        await persist('accepted');
        process.stdout.write('Verified repair after ' + attempt + ' proposal(s) across ' + report.counts.executed + ' cases\n');
        return 0;
      }
      counterexample = report.smallest.overall;
      rejectedClear = report.smallest.byClass['deliberate-clear'] ?? null;
      if (!counterexample) throw new Error('Rejected proposal is missing its counterexample');
      entry.witnessSha256 = counterexample.sha256;
      await save(label + '-witness.json', counterexample);
      if (rejectedClear) await save(label + '-clear-witness.json', rejectedClear);
      entry.outcome = 'rejected';
      await persist('incomplete');
    } catch (error) {
      await persist('incomplete');
      throw error;
    }
  }
  await persist('exhausted');
  process.stdout.write('No verified repair after three proposals\n');
  return 1;
}
