import { Flap } from './motion.js';
import { Icon } from './icon.js';
import { baselinePolicy, naivePolicy, referencePolicy } from '@oldtab/fixtures';
import type { RepairProposal } from '@oldtab/fixtures';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Observation, Witness } from '@oldtab/core';
import { Code } from './code.js';
import { repairCapture } from './repair-capture.js';
import type { ReportEvidence } from './protocol.js';
import type { StudioPolicy, StudioResponse } from './studio-protocol.js';

const fields = {
  missing: 'Omitted fields', objects: 'Nested objects', legacyDefaults: 'Legacy defaults', explicitEmpty: 'Explicit empty',
} as const;

function observation(entry: Observation): string {
  return entry.present ? JSON.stringify(entry.value) : 'Absent';
}

function ClearWitness({ witness }: { witness: Witness }) {
  const { payload } = witness;
  return <details className="studio-witness">
    <summary>Inspect deliberate-clear witness</summary>
    <p className="request-line"><span>{payload.request.method}</span> {payload.request.path} · HTTP {payload.status}</p>
    <dl className="matrix-facts">
      <div><dt>Case</dt><dd><code aria-label="Witness case ID">{payload.caseId}</code></dd></div>
      <div><dt>JSON Pointer</dt><dd><code>{payload.pointer}</code></dd></div>
      <div><dt>Expected</dt><dd><code aria-label="Expected value">{observation(payload.expected)}</code></dd></div>
      <div><dt>Actual</dt><dd><code aria-label="Actual value">{observation(payload.actual)}</code></dd></div>
    </dl>
    <div className="matrix-digest"><span>Witness SHA-256</span><code aria-label="Witness SHA-256">{witness.sha256}</code></div>
    <Code title="Request payload" data={payload.request.body} />
    <Code title="Before storage" data={payload.before} />
    <Code title="After storage" data={payload.after} />
  </details>;
}

function PolicyCard({ name, origin, result, preview, children }: {
  preview: StudioPolicy['policy'] | RepairProposal;
  name: string;
  origin: string;
  result: StudioPolicy | undefined;
  children?: ReactNode;
}) {
  const counts = result?.report.counts;
  const policy = result?.policy ?? preview;
  const accepted = result?.report.verdict === 'pass';
  return <section className="panel studio-card" aria-label={name} data-verdict={result?.report.verdict}>
    <h2>{name === 'Repair' && repairCapture ? 'Codex repair' : name}</h2>
    <p className="studio-origin">{result?.origin ?? origin}</p>
    {result && counts ? <div className="studio-results">
      <span className={'matrix-verdict ' + result.report.verdict}>
        <Icon name={accepted ? 'check' : 'warning'} />{accepted ? 'Accepted' : 'Rejected'}
      </span>
      <p><Flap value={counts.passed} /> passed · <Flap value={counts.failed} /> failed</p>
      <p><Flap value={counts.executed} /> executed · <Flap value={counts.excluded} /> excluded</p>
    </div> : <p className="studio-pending">Awaiting verification</p>}
    <dl className="studio-fields">
      {Object.entries(fields).map(([field, label]) => {
        const key = field as keyof typeof fields;
        const value = 'ops' in policy
          ? policy.ops.find(({ path }) => path === '/' + key)?.value ?? baselinePolicy[key]
          : policy[key];
        const changed = value !== baselinePolicy[key];
        return <div key={field} data-field={field}>
          <dt>{label}</dt>
          <dd>{changed && <><s>{baselinePolicy[key]}</s><Icon name="arrow" /></>}
            <code>{value}</code>
          </dd>
        </div>;
      })}
    </dl>
    {result && <>
      {result.recorded && <p className="studio-parity">Matches recorded CLI digest</p>}
      <details className="studio-report">
        <summary>Report digest</summary>
        <code>{result.digest}</code>
      </details>
      {children}
    </>}
  </section>;
}

const controlPreview = repairCapture?.naive?.proposal ?? repairCapture?.control?.proposal ?? naivePolicy;
const repairPreview = repairCapture?.accepted?.proposal ?? referencePolicy;

export function RepairStudio({ onStart, onVerification }: {
  onStart(): number;
  onVerification(id: number, result: ReportEvidence): void;
}) {
  const [result, setResult] = useState<StudioResponse>();
  const [pending, setPending] = useState(false);
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  const verified = result?.state === 'complete' ? result : undefined;
  const clear = verified?.naive.report.smallest.byClass['deliberate-clear'];
  const origin = repairCapture?.accepted ? 'Recorded Codex proposal' : 'Scripted reference';

  function run() {
    if (worker.current) return;
    setPending(true);
    setResult(undefined);
    const id = onStart();
    const process = new Worker(new URL('./studio.worker.ts', import.meta.url), { type: 'module' });
    worker.current = process;
    const finish = (response: StudioResponse) => {
      setResult(response);
      if (response.state === 'complete') onVerification(id, response.evidence);
      setPending(false);
      process.terminate();
      worker.current = null;
    };
    process.onmessage = ({ data }: MessageEvent<StudioResponse>) => finish(data);
    process.onerror = () => finish({ state: 'error', message: 'The verifier worker could not complete.' });
    process.postMessage(null);
  }

  return <div className="studio">
    <div className="studio-toolbar">
      <p>Run all three policies against the frozen Order and Billing Profile suite.</p>
      <button type="button" className="button primary" disabled={pending} onClick={run}><Icon name="play" />Verify policies</button>
    </div>
    <p className="studio-status" role="status" aria-atomic="true">
      {pending ? 'Verifying both domains…' : verified ? verified.evidence.evidence?.parity === 'mismatch' ? 'Verification complete · recorded digest mismatch' : 'Verification complete'
        : result?.state === 'error' ? result.message : ''}
    </p>
    <div className="studio-grid">
      <PolicyCard name="Baseline" preview={baselinePolicy} origin="Frozen baseline" result={verified?.baseline} />
      <PolicyCard name="Naive empty-value proposal" preview={controlPreview} origin={repairCapture?.naive ? 'Recorded Codex proposal' : 'Scripted negative control'} result={verified?.naive}>
        {clear && <ClearWitness witness={clear} />}
      </PolicyCard>
      <PolicyCard name="Repair" preview={repairPreview} origin={origin} result={verified?.repair} />
    </div>
  </div>;
}
