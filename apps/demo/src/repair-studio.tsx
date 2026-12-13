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

function PolicyCard({ name, origin, result, children }: {
  name: string; origin: string; result: StudioPolicy | undefined; children?: ReactNode;
}) {
  const counts = result?.report.counts;
  return <section className="panel studio-card" aria-label={name}>
    <h2>{name}</h2>
    <p className="studio-origin">{result?.origin ?? origin}</p>
    {result && counts && <>
      <p className={'matrix-verdict ' + result.report.verdict}>
        {result.report.verdict === 'pass' ? 'Pass' : 'Rejected'} · {counts.passed} passed · {counts.failed} failed
      </p>
      <p className="studio-scope">{counts.executed} executed · {counts.excluded} excluded</p>
      <dl className="studio-fields">
        {Object.entries(fields).map(([field, label]) => <div key={field}>
          <dt>{label}</dt><dd><code>{result.policy[field as keyof typeof fields]}</code></dd>
        </div>)}
      </dl>
      {result.recorded && <p className="studio-parity">Matches recorded CLI digest</p>}
      <details className="studio-report">
        <summary>Report digest</summary>
        <code>{result.digest}</code>
      </details>
      {children}
    </>}
  </section>;
}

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
      <button type="button" className="button primary" disabled={pending} onClick={run}>Verify policies</button>
    </div>
    <p className="studio-status" role="status" aria-atomic="true">
      {pending ? 'Verifying both domains…' : verified ? verified.evidence.evidence?.parity === 'mismatch' ? 'Verification complete · recorded digest mismatch' : 'Verification complete'
        : result?.state === 'error' ? result.message : ''}
    </p>
    <div className="studio-grid">
      <PolicyCard name="Baseline" origin="Frozen baseline" result={verified?.baseline} />
      <PolicyCard name="Naive empty-value proposal" origin={repairCapture?.naive ? 'Recorded Codex proposal' : 'Scripted negative control'} result={verified?.naive}>
        {clear && <ClearWitness witness={clear} />}
      </PolicyCard>
      <PolicyCard name="Repair" origin={origin} result={verified?.repair} />
    </div>
  </div>;
}
