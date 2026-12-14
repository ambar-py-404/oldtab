import { useEffect, useRef, useState } from 'react';
import { Code } from './code.js';
import { useDownload } from './evidence-vault.js';
import { Flap, Strike } from './motion.js';
import { clearPath, modes, readObject } from './sandbox-model.js';
import type { SandboxInput, SandboxMode } from './sandbox-model.js';
import type { SandboxReply } from './sandbox.worker.js';
import type { Observation } from '@oldtab/core';
import type { ReportEvidence } from './protocol.js';

const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const templates = {
  'Fintech Payout': {
    record: pretty({ merchant: 'नीलकमल Payments', payoutNote: 'शुक्रवार को भेजें 🪷', cadence: 'daily',
      settlement: { bankAccount: { routing: { ifsc: 'DEMO0000042', rail: 'NEFT' } } },
      payoutSplits: [{ destination: 'reserve', basisPoints: 1250 }, { destination: 'merchant', basisPoints: 8750 }] }),
    payload: pretty({ merchant: 'नीलकमल व्यापार', cadence: 'weekly',
      settlement: { bankAccount: { routing: { ifsc: 'DEMO0000043' } } } }),
    defaults: pretty({ cadence: 'weekly' }), path: '/payoutNote',
  },
  'SaaS Account': {
    record: pretty({ team: 'Studio North', plan: 'growth', profile: { locale: 'hi-IN', contact: 'ops@example.test' },
      integrations: [{ kind: 'webhook', enabled: true }] }),
    payload: pretty({ team: 'Studio South', profile: { locale: 'en-IN' } }),
    defaults: '{}', path: '/profile/contact',
  },
  'Custom Blank': { record: '{}', payload: '{}', defaults: '{}', path: '' },
};

const observation = (value: Observation) => value.present ? JSON.stringify(value.value) : 'Field absent';

function SandboxResult({ run, onInspect }: { run: ReportEvidence; onInspect(): void }) {
  const [copy, setCopy] = useState('');
  const download = useDownload(run.canonical);
  const { report } = run;
  return <>
    <section className="panel sandbox-result" aria-label="Custom audit result">
      <div className="sandbox-verdict" role="status">
        <strong className={'matrix-verdict ' + report.verdict}>{report.verdict.toUpperCase()}</strong>
        <span><Flap value={report.witnesses.length} /> violations</span>
      </div>
      {report.cases.map((entry) => {
        if (entry.verdict === 'error') return null;
        const witnesses = report.witnesses.filter(({ payload }) => payload.caseId === entry.caseId);
        return <section className="sandbox-case" key={entry.caseId}>
          <div className="sandbox-verdict">
            <h3>{entry.caseId === 'custom-legacy-update' ? 'Legacy v1 update' : 'Deliberate v2 clear'}</h3>
            <span className="http">{entry.execution.status} OK</span>
          </div>
          {witnesses.length > 0 && <ul className="sandbox-witnesses">
            {witnesses.map(({ payload }) => <li key={payload.invariantId}>
              <code>{payload.pointer || '(root)'}</code><span>{payload.failureClass}</span>
              <dl>
                <div><dt>Expected</dt><dd>{observation(payload.expected)}</dd></div>
                <div><dt>Actual</dt><dd>{!payload.actual.present && payload.expected.present
                  ? <><Strike>{observation(payload.expected)}</Strike><span>Field absent</span></>
                  : observation(payload.actual)}</dd></div>
              </dl>
            </li>)}
          </ul>}
          <details open>
            <summary>Before and after storage</summary>
            <div className="code-grid sandbox-storage">
              <Code title="Before storage" data={entry.execution.before} />
              <div className={entry.verdict === 'pass' ? 'proof-replace' : ''}>
                <Code title="After storage" data={entry.execution.after} />
              </div>
            </div>
          </details>
        </section>;
      })}
    </section>
    <section className="panel sandbox-evidence" aria-labelledby="sandbox-evidence-title">
      <h2 id="sandbox-evidence-title">Canonical evidence</h2>
      <p>Report SHA-256</p><code aria-label="Custom report SHA-256">{run.digest}</code>
      <div className="vault-actions">
        {download && <a className="button primary" href={download} download="oldtab-custom-report.json">Download JSON</a>}
        <button className="button secondary" type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(run.digest); setCopy('Digest copied'); }
          catch { setCopy('Clipboard unavailable. Select the digest to copy it.'); }
        }}>Copy Digest</button>
        <a href="#/vault" className="button secondary" onClick={onInspect}>Inspect in Evidence Vault</a>
      </div>
      <p role="status">{copy}</p>
      <details><summary>RFC 8785 Canonical JSON</summary><pre tabIndex={0} aria-label="Custom canonical JSON">{run.canonical}</pre></details>
      <details><summary>Node verification snippet</summary>
        <p>Save this as <code>custom.test.mjs</code> in the Old Tab workspace. With Node 24, run <code>npm run build</code> and <code>node --test custom.test.mjs</code>.</p>
        <pre tabIndex={0} aria-label="Custom Node verification snippet">{run.evidence?.snippet}</pre>
      </details>
    </section>
  </>;
}

export function Sandbox({ onInspect }: { onInspect(run: ReportEvidence): void }) {
  const [input, setInput] = useState<SandboxInput>({ ...templates['Fintech Payout'], mode: 'overwrite', clear: 'empty' });
  const [run, setRun] = useState<ReportEvidence>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  const fields = [
    ['record', 'Stored v2 Record'], ['payload', 'Legacy v1 Old-Tab Update Payload'], ['defaults', 'Synthesized v1 defaults'],
  ] as const;
  const errors = new Map<string, string>();
  for (const [key] of fields) {
    try {
      const object = readObject(input[key]);
      if (key === 'defaults' && Object.values(object).some((value) => typeof value !== 'string')) {
        throw new Error('Use top-level keys and enum strings.');
      }
    } catch (failure) { errors.set(key, (failure as Error).message); }
  }
  if (input.path && !errors.has('record')) {
    try { clearPath(readObject(input.record), input.path); }
    catch (failure) { errors.set('path', (failure as Error).message); }
  }

  function change(update: Partial<SandboxInput>) {
    worker.current?.terminate();
    worker.current = null;
    setPending(false);
    setInput((previous) => ({ ...previous, ...update }));
    setRun(undefined);
    setError('');
  }

  function start() {
    if (worker.current || errors.size) return;
    setError('');
    setRun(undefined);
    setPending(true);
    const active = new Worker(new URL('./sandbox.worker.ts', import.meta.url), { type: 'module' });
    worker.current = active;
    function finish(result: SandboxReply) {
      if (worker.current !== active) return;
      active.terminate();
      worker.current = null;
      setPending(false);
      if ('run' in result) setRun(result.run);
      else setError(result.error);
    }
    active.onmessage = ({ data }: MessageEvent<SandboxReply>) => finish(data);
    active.onerror = () => finish({ error: 'The custom verifier could not complete.' });
    active.postMessage(input);
  }

  return <div className="sandbox">
    <p className="intro">Audit your own JSON record offline. Fields in the v1 payload are intended writes. Omitted fields should survive.</p>
    <form onSubmit={(event) => { event.preventDefault(); start(); }}>
      <div className="sandbox-templates" aria-label="Starter templates">
        {Object.entries(templates).map(([name, template]) =>
          <button type="button" className="button secondary" key={name} onClick={() => change({ ...template, clear: 'empty' })}>{name}</button>)}
      </div>
      <div className="sandbox-grid">
        {fields.map(([key, label]) => <div className="panel sandbox-field" key={key}>
          <label htmlFor={'sandbox-' + key}>{label}</label>
          {key === 'defaults' && <p>Optional. Declare top-level enum values that v1 synthesizes. Use <code>{'{}'}</code> for none.</p>}
          <textarea id={'sandbox-' + key} rows={key === 'defaults' ? 3 : 9} spellCheck={false} value={input[key]}
            aria-invalid={errors.has(key)} aria-describedby={errors.has(key) ? 'sandbox-error-' + key : undefined}
            onChange={(event) => change({ [key]: event.target.value })} />
          {errors.has(key) && <p id={'sandbox-error-' + key} className="sandbox-error" role="alert">{errors.get(key)}</p>}
        </div>)}
        <div className="panel sandbox-field">
          <label htmlFor="sandbox-clear-path">Optional v2 Deliberate Clear field path</label>
          <input id="sandbox-clear-path" placeholder="/payoutNote" value={input.path} aria-invalid={errors.has('path')}
            aria-describedby={errors.has('path') ? 'sandbox-path-error' : undefined}
            onChange={(event) => change({ path: event.target.value })} />
          {errors.has('path') && <p id="sandbox-path-error" className="sandbox-error" role="alert">{errors.get('path')}</p>}
          <label htmlFor="sandbox-clear-value">Clear value</label>
          <select id="sandbox-clear-value" value={input.clear}
            onChange={(event) => change({ clear: event.target.value === 'null' ? 'null' : 'empty' })}>
            <option value="empty">Empty string (&quot;&quot;)</option><option value="null">null</option>
          </select>
        </div>
      </div>
      <div className="panel sandbox-field sandbox-mode">
        <label htmlFor="sandbox-mode">Backend Update Behavior</label>
        <select className="detent" id="sandbox-mode" value={input.mode} aria-describedby="sandbox-mode-info"
          onChange={(event) => change({ mode: event.target.value as SandboxMode })}>
          {Object.entries(modes).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <p id="sandbox-mode-info">{modes[input.mode][1]} Arrays are replaced as whole values.</p>
        <button type="submit" className="button primary" disabled={pending || errors.size > 0}>Run Custom Audit</button>
      </div>
    </form>
    {pending && <p role="status">Running custom audit…</p>}
    {error && <p className="sandbox-error" role="alert">{error}</p>}
    {run && <SandboxResult key={run.digest} run={run} onInspect={() => onInspect(run)} />}
  </div>;
}
