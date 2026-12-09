import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { CaseExecution } from '@oldtab/core';
import { Code } from './code.js';
import { FailureMatrix } from './failure-matrix.js';
import type { SelectedClass } from './failure-matrix.js';
import { domainNames, policyNames } from './protocol.js';
import type { Domain, LabRun, MatrixRun, Policy, ReportEvidence, WorkbenchCommand, WorkbenchResponse } from './protocol.js';

const views = [
  { route: 'lab', title: 'Live Skew Lab' },
  { route: 'matrix', title: 'Failure Matrix' },
  { route: 'repair', title: 'CEGIS Repair Studio' },
  { route: 'evidence', title: 'Evidence Vault' },
] as const;
type Route = (typeof views)[number]['route'];

function activeRoute(): Route {
  const route = location.hash.slice(2);
  return views.find((view) => view.route === route)?.route ?? 'lab';
}

function execution(run?: LabRun): CaseExecution | undefined {
  const result = run?.report.cases[0];
  return result && result.verdict !== 'error' ? result.execution : undefined;
}

function instructionText(value: unknown): string {
  return typeof value === 'string' ? value || 'Empty string' : value === null ? 'Null' : 'Field absent';
}


function PanelTitle({ version, children }: { version: string; children: ReactNode }) {
  return <div className="panel-heading"><h2>{children}</h2><span className="version">{version}</span></div>;
}

function Evidence({ run }: { run: ReportEvidence | undefined }) {
  const [download, setDownload] = useState<string>();
  useEffect(() => {
    if (!run) return;
    const url = URL.createObjectURL(new Blob([run.canonical], { type: 'application/json' }));
    setDownload(url);
    return () => URL.revokeObjectURL(url);
  }, [run]);
  if (!run) return <p className="empty">Run a custom replay in the Live Skew Lab or a frozen suite in the Failure Matrix to collect evidence.</p>;
  const witness = run.report.smallest.overall;
  return <article className="panel auxiliary">
    <h2>Canonical report</h2>
    <dl className="evidence-list">
      <div><dt>Report SHA-256</dt><dd><code aria-label="Report SHA-256">{run.digest}</code></dd></div>
      <div><dt>Contract SHA-256</dt><dd><code>{run.report.contractSha256}</code></dd></div>
      {witness && <div><dt>Witness SHA-256</dt><dd><code>{witness.sha256}</code></dd></div>}
    </dl>
    {download && <a className="button secondary" href={download} download={'oldtab-' + run.policy + '.json'}>Download canonical report</a>}
  </article>;
}

export function App() {
  const [route, setRoute] = useState<Route>(activeRoute);
  const [draft, setDraft] = useState('Use side door');
  const [stored, setStored] = useState('Use side door');
  const [run, setRun] = useState<LabRun>();
  const [baseline, setBaseline] = useState<LabRun>();
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [matrixDomain, setMatrixDomain] = useState<Domain>('order');
  const [matrixPolicy, setMatrixPolicy] = useState<Policy>('baseline');
  const [selectedClass, setSelectedClass] = useState<SelectedClass>('omission');
  const [matrixRuns, setMatrixRuns] = useState<Partial<Record<Policy, Partial<Record<Domain, MatrixRun>>>>>({});
  const [matrixNotice, setMatrixNotice] = useState('');
  const [evidenceScope, setEvidenceScope] = useState<'lab' | 'matrix'>('lab');
  const [inspect, setInspect] = useState(false);
  const worker = useRef<Worker>(null);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const onHashChange = () => setRoute(activeRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const active = new Worker(new URL('./run.worker.ts', import.meta.url), { type: 'module' });
    worker.current = active;
    active.onmessage = ({ data }: MessageEvent<WorkbenchResponse>) => {
      setPending(false);
      if (data.action === 'saved') {
        setStored(data.instruction);
        setNotice('Delivery instruction saved in Today’s Tab.');
      } else if (data.action === 'result') {
        setRun(data.run);
        setEvidenceScope('lab');
        setStored(data.run.instruction);
        if (data.run.policy === 'baseline') setBaseline(data.run);
        const result = data.run.report.cases[0];
        if (result?.verdict === 'error') setNotice(result.error);
      } else if (data.action === 'matrix-result') {
        const policy = data.runs[0]!.policy;
        setMatrixRuns((prior) => ({
          ...prior, [policy]: { ...prior[policy], ...Object.fromEntries(data.runs.map((result) => [result.domain, result])) },
        }));
        setEvidenceScope('matrix');
        const scope = data.runs.length === 2 ? 'Both domains' : domainNames[data.runs[0]!.domain];
        setMatrixNotice(scope + ' finished · ' + policyNames[policy]);
      } else if (data.scope === 'matrix') setMatrixNotice(data.message);
      else setNotice(data.message);
    };
    active.onerror = () => {
      setPending(false);
      const message = 'The verifier could not run. Reload the workbench to try again.';
      setNotice(message);
      setMatrixNotice(message);
    };
    return () => {
      worker.current = null;
      active.terminate();
    };
  }, []);

  function dispatch(command: WorkbenchCommand) {
    if (!worker.current || pending) return;
    setPending(true);
    if (command.action === 'matrix') setMatrixNotice('');
    else setNotice('');
    worker.current.postMessage(command);
  }

  const matrixRun = matrixRuns[matrixPolicy]?.[matrixDomain];
  const showMatrix = route === 'matrix' || (route === 'evidence' && evidenceScope === 'matrix');
  const repaired = run?.policy === 'repaired';
  const result = execution(run);
  const before = execution(baseline);
  const failed = run?.report.verdict === 'fail';
  const outcome = failed ? 'Delivery instruction removed' : 'Delivery instruction preserved';

  function repair() {
    if (baseline) dispatch({ action: 'replay', policy: 'repaired', previous: baseline.instruction, instruction: baseline.instruction });
  }

  return <>
    <a className="skip" href="#workbench" onClick={(event) => {
      event.preventDefault();
      main.current?.focus();
    }}>Skip to content</a>
    <header className="header">
      <div className="header-inner">
        <a className="brand" href="#/lab"><span className="mark" aria-hidden="true"><i /><i /></span>Old Tab</a>
        <nav aria-label="Workbench">
          {views.map((view) => <a key={view.route} href={'#/' + view.route}
            aria-current={route === view.route ? 'page' : undefined}>{view.title}</a>)}
        </nav>
      </div>
    </header>

    <main id="workbench" tabIndex={-1} ref={main}>
      <div className="context"><span className="indicator" />
        {showMatrix ? <>
          {domainNames[matrixDomain]} <span className="divider">/</span> Frozen suite
          <span className="divider">/</span> {policyNames[matrixPolicy]}{matrixRun && ' · ' + matrixRun.report.verdict}
        </> : <>
          Order <span className="divider">/</span> Custom one-case replay
          {run && <><span className="divider">/</span> {repaired ? 'Retain omitted fields' : 'Baseline'} · {run.report.verdict}</>}
        </>}
      </div>
      <h1>{views.find((view) => view.route === route)?.title}</h1>

      {route === 'lab' && <>
        <p className="intro">A save can return <strong>200 OK</strong> and still erase a customer’s delivery instruction.</p>
        <div className="tab-grid">
          <section className="panel today">
            <PanelTitle version="v2">Today’s Tab</PanelTitle>
            <form onSubmit={(event) => {
              event.preventDefault();
              dispatch({ action: 'save', previous: stored, instruction: draft });
            }}>
              <label htmlFor="instruction">Delivery instruction</label>
              <textarea id="instruction" value={draft} onChange={(event) => setDraft(event.target.value)} rows={2} />
              <button type="submit" className="button secondary" disabled={pending}>Save instruction</button>
            </form>
          </section>
          <section className="panel yesterday">
            <PanelTitle version="v1">Yesterday’s Tab</PanelTitle>
            <label htmlFor="recipient">Recipient</label>
            <input id="recipient" value="Bea" readOnly />
            <button type="button" className="button primary" disabled={pending} onClick={() =>
              dispatch({ action: 'replay', policy: 'baseline', previous: stored, instruction: draft })}>
              Save from Yesterday’s Tab <span aria-hidden="true">↗</span>
            </button>
          </section>
        </div>
      </>}

      {(route === 'lab' || route === 'repair') && <div className="notice" role="status" aria-atomic="true">
        {pending ? 'Running the verifier…' : notice || (result && <div className={'result ' + (failed ? 'loss' : 'kept')} key={run?.digest}>
          <div className="result-verdict">
            <span className="http">{result.status}{result.status === 200 ? ' OK' : ''}</span>
            <strong>{outcome}</strong>
          </div>
          <div className="storage-change">
            {failed
              ? <><del>{instructionText(result.before.deliveryInstructions)}</del><span className="arrow" aria-hidden="true">→</span><span className="absent">{instructionText(result.after.deliveryInstructions)}</span></>
              : <span className="preserved">{instructionText(result.after.deliveryInstructions)}</span>}
          </div>
        </div>)}
      </div>}

      {route === 'lab' && result && <>
        <div className="action-row">
          <button className="button primary" type="button" disabled={!baseline || pending} onClick={repair}>Replay with Repair <span aria-hidden="true">↻</span></button>
        </div>
        <details open={inspect} onToggle={(event) => setInspect(event.currentTarget.open)}>
          <summary>Inspect request and storage</summary>
          <div className="request-line"><span>{result.request.method}</span> {result.request.path}</div>
          <div className="code-grid">
            <Code title="Request payload" data={result.request.body} />
            <Code title="Before storage" data={result.before} />
            <Code title="After storage" data={result.after} />
          </div>
          <Code title="Request headers" data={result.request.headers} />
        </details>
      </>}

      {route === 'matrix' && <FailureMatrix
        domain={matrixDomain} policy={matrixPolicy} selected={selectedClass}
        onDomain={(domain) => { setMatrixDomain(domain); setEvidenceScope('matrix'); setMatrixNotice(''); }}
        onPolicy={(policy) => { setMatrixPolicy(policy); setEvidenceScope('matrix'); setMatrixNotice(''); }}
        onSelect={(selection) => { setSelectedClass(selection); setEvidenceScope('matrix'); }}
        onRun={(both) => dispatch({ action: 'matrix', domains: both ? ['order', 'billing'] : [matrixDomain], policy: matrixPolicy })}
        pending={pending} notice={matrixNotice} run={matrixRun}
      />}

      {route === 'repair' && <section className="panel auxiliary">
        <h2>Retain omitted fields</h2>
        <p>The scripted repair keeps storage fields when the older client leaves them out of its request.</p>
        {before && <div className="code-grid pair">
          <Code title="Baseline storage" data={before.after} />
          {repaired && result && <Code title="Repaired storage" data={result.after} />}
        </div>}
        <button type="button" className="button primary" disabled={!baseline || pending} onClick={repair}>Replay with Repair</button>
        {!baseline && <p>Run the baseline in the Live Skew Lab to capture the starting record.</p>}
      </section>}

      {route === 'evidence' && <Evidence run={evidenceScope === 'matrix' ? matrixRun : run} />}
    </main>
    <footer><span>Old Tab</span><span>Version skew workbench</span></footer>
  </>;
}
