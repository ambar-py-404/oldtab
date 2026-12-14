import { Icon } from './icon.js';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { CaseExecution, JsonObject } from '@oldtab/core';
import { Sandbox } from './sandbox.js';
import { Strike } from './motion.js';
import { Code } from './code.js';
import { EvidenceVault } from './evidence-vault.js';
import { FailureMatrix } from './failure-matrix.js';
import { RepairStudio } from './repair-studio.js';
import type { SelectedClass } from './failure-matrix.js';
import { domainNames, policyNames } from './protocol.js';
import type { Domain, LabRun, MatrixRun, Policy, ReportEvidence, WorkbenchCommand, WorkbenchReply, WorkbenchRequest } from './protocol.js';

const views = [
  { route: 'lab', title: 'Live Skew Lab' },
  { route: 'matrix', title: 'Failure Matrix' },
  { route: 'repair', title: 'CEGIS Repair Studio' },
  { route: 'sandbox', title: 'Custom Sandbox' },
  { route: 'evidence', title: 'Evidence Vault' },
] as const;
type Route = (typeof views)[number]['route'];

function activeRoute(): Route {
  const hash = location.hash.slice(2);
  const route = hash === 'studio' ? 'repair' : hash === 'vault' ? 'evidence' : hash;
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
  return <div className="panel-heading">
    <span className="lights" aria-hidden="true"><i /><i /><i /></span>
    <h2><Icon name="tab" />{children}</h2>
    <span className="version">{version} · {version === 'v2' ? 'Current' : 'Stale'}</span>
  </div>;
}

export function App() {
  const [route, setRoute] = useState<Route>(activeRoute);
  const [draft, setDraft] = useState('Use side door');
  const [stored, setStored] = useState<JsonObject>({ recipient: 'Ada', deliveryInstructions: 'Use side door' });
  const [run, setRun] = useState<LabRun>();
  const [baseline, setBaseline] = useState<LabRun>();
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [matrixDomain, setMatrixDomain] = useState<Domain>('order');
  const [matrixPolicy, setMatrixPolicy] = useState<Policy>('baseline');
  const [selectedClass, setSelectedClass] = useState<SelectedClass>('omission');
  const [matrixRuns, setMatrixRuns] = useState<Partial<Record<Policy, Partial<Record<Domain, MatrixRun>>>>>({});
  const [matrixActivity, setMatrixActivity] = useState<Partial<Record<Policy, {
    pending: boolean; notice: string; domains: readonly Domain[];
  }>>>({});
  const [sandboxRun, setSandboxRun] = useState<ReportEvidence>();
  const [studioRun, setStudioRun] = useState<ReportEvidence>();
  const [evidenceScope, setEvidenceScope] = useState<'lab' | 'matrix' | 'studio' | 'capture' | 'sandbox'>('capture');
  const [inspect, setInspect] = useState(false);
  const worker = useRef<Worker>(null);
  const main = useRef<HTMLElement>(null);
  const nextRunId = useRef(0);
  const jobs = useRef(new Map<number, WorkbenchCommand>());
  const studioRunId = useRef<number | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(activeRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const active = new Worker(new URL('./run.worker.ts', import.meta.url), { type: 'module' });
    worker.current = active;
    active.onmessage = ({ data }: MessageEvent<WorkbenchReply>) => {
      const command = jobs.current.get(data.id);
      if (!command) return;
      jobs.current.delete(data.id);
      if (command.action === 'matrix') {
        const { policy, domains } = command;
        let notice = 'The Matrix worker could not complete.';
        if (data.action === 'matrix-result') {
          setMatrixRuns((prior) => ({
            ...prior, [policy]: { ...prior[policy], ...Object.fromEntries(data.runs.map((result) => [result.domain, result])) },
          }));
          const scope = domains.length === 2 ? 'Both domains' : domainNames[domains[0]!];
          notice = scope + ' finished · ' + policyNames[policy];
        } else if (data.action === 'error') notice = data.message;
        setMatrixActivity((prior) => ({ ...prior, [policy]: { pending: false, notice, domains } }));
        return;
      }
      setPending(false);
      if (data.action === 'saved') {
        setStored(data.record);
        setNotice('Delivery instruction saved in Today’s Tab.');
      } else if (data.action === 'result') {
        setRun(data.run);
        const result = data.run.report.cases[0];
        if (result?.verdict === 'error') setNotice(result.error);
        else if (result) {
          setStored(result.execution.after);
          if (data.run.policy === 'baseline') setBaseline(data.run);
        }
      } else if (data.action === 'error') setNotice(data.message);
    };
    active.onerror = () => {
      jobs.current.clear();
      setPending(false);
      const message = 'The verifier could not run. Reload the workbench to try again.';
      setNotice(message);
      setMatrixActivity((prior) => Object.fromEntries(Object.entries(prior).map(([policy, state]) =>
        [policy, state.pending ? { ...state, pending: false, notice: message } : state])));
    };
    return () => {
      worker.current = null;
      active.terminate();
    };
  }, []);

  useEffect(() => {
    document.title = views.find((view) => view.route === route)!.title + ' · Old Tab';
  }, [route]);

  function dispatch(command: WorkbenchCommand) {
    if (!worker.current) return;
    if (command.action === 'matrix' ? matrixActivity[command.policy]?.pending : pending) return;
    const id = ++nextRunId.current;
    jobs.current.set(id, command);
    if (command.action === 'matrix') {
      setEvidenceScope('matrix');
      setMatrixActivity((prior) => ({
        ...prior, [command.policy]: { pending: true, notice: '', domains: command.domains },
      }));
      setMatrixRuns((prior) => {
        const updated = { ...prior[command.policy] };
        for (const domain of command.domains) delete updated[domain];
        return { ...prior, [command.policy]: updated };
      });
    } else {
      setEvidenceScope('lab');
      setPending(true);
      setNotice('');
      setRun(undefined);
      if (command.action === 'save' || command.policy === 'baseline') setBaseline(undefined);
    }
    worker.current.postMessage({ id, command } satisfies WorkbenchRequest);
  }

  const activity = matrixActivity[matrixPolicy];
  const matrixRun = matrixRuns[matrixPolicy]?.[matrixDomain];
  const showStudio = route === 'repair' || (route === 'evidence' && (evidenceScope === 'studio' || evidenceScope === 'capture'));
  const showMatrix = route === 'matrix' || (route === 'evidence' && evidenceScope === 'matrix');
  const repaired = run?.policy === 'repaired';
  const result = execution(run);
  const failed = run?.report.verdict === 'fail';
  const outcome = failed ? 'Delivery instruction removed'
    : result && Object.hasOwn(result.after, 'deliveryInstructions') ? 'Delivery instruction preserved' : 'No saved delivery instruction';

  function repair() {
    const record = execution(baseline)?.before;
    if (record) dispatch({ action: 'replay', policy: 'repaired', record });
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
            aria-current={route === view.route ? 'page' : undefined}><Icon name={view.route} />{view.title}</a>)}
        </nav>
        <span className="local"><i />Runs locally</span>
      </div>
    </header>

    <main id="workbench" data-view={route} tabIndex={-1} ref={main}>
      <div className="context"><span className="indicator" />
        {route === 'sandbox' || (route === 'evidence' && evidenceScope === 'sandbox')
          ? 'Custom schema / Browser verification' : showStudio ? <>
          Order and Billing Profile <span className="divider">/</span> Frozen suite
          {studioRun && <><span className="divider">/</span> {studioRun.evidence?.parity === 'match' ? 'Verified repair' : 'Browser replay'} · {studioRun.report.verdict}</>}
        </> : showMatrix ? <>
          {domainNames[matrixDomain]} <span className="divider">/</span> Frozen suite
          <span className="divider">/</span> {policyNames[matrixPolicy]}{matrixRun && ' · ' + matrixRun.report.verdict}
        </> : <>
          E-commerce Order <span className="divider">/</span> Custom one-case replay
          {run && <><span className="divider">/</span> {repaired ? 'Retain omitted fields' : 'Baseline'} · {run.report.verdict}</>}
        </>}
      </div>
      <h1>{views.find((view) => view.route === route)?.title}</h1>

      {route === 'lab' && <>
        <p className="intro">Save an instruction, then save from yesterday’s tab. What survives a <strong>200 OK</strong>?</p>
        <div className="tab-grid">
          <section className="panel today">
            <PanelTitle version="v2">Today’s Tab</PanelTitle>
            <form onSubmit={(event) => {
              event.preventDefault();
              dispatch({ action: 'save', record: stored, instruction: draft });
            }}>
              <label htmlFor="instruction">Delivery instruction</label>
              <textarea id="instruction" value={draft} onChange={(event) => setDraft(event.target.value)} rows={2} />
              <button type="submit" className="button secondary" disabled={pending}><Icon name="save" />Save instruction</button>
            </form>
          </section>
          <section className="panel yesterday">
            <PanelTitle version="v1">Yesterday’s Tab</PanelTitle>
            <label htmlFor="recipient">Recipient</label>
            <div className="recipient-edit">
              {stored.recipient !== 'Bea' && <><span aria-hidden="true">{String(stored.recipient)}</span><Icon name="arrow" /></>}
              <input id="recipient" value="Bea" readOnly />
              <small>{stored.recipient === 'Bea' ? 'Saved' : 'Preloaded edit'}</small>
            </div>
            <button type="button" className="button primary" disabled={pending} onClick={() =>
              dispatch({ action: 'replay', policy: 'baseline', record: stored })}>
              Save from Yesterday’s Tab <Icon name="arrow" />
            </button>
          </section>
        </div>
      </>}

      {route === 'lab' && <section className="storage" aria-label="Storage comparison">
        <div className="storage-heading">
          <h2><Icon name="storage" />Order storage</h2>
          <code>/orders/1</code>
        </div>
        <div className="notice" role="status" aria-atomic="true">
          {pending ? 'Running the verifier…' : notice || (result && (
            <div className={'result ' + (failed ? 'loss' : 'kept')} key={run?.digest}>
              <div className="result-verdict">
                <span className="http">{result.status}{result.status === 200 ? ' OK' : ''}</span>
                <strong><Icon name={failed ? 'warning' : 'check'} />{outcome}</strong>
              </div>
              <div className="storage-change">
                <div><small>Before</small>
                  {failed ? <Strike>{instructionText(result.before.deliveryInstructions)}</Strike>
                    : <span>{instructionText(result.before.deliveryInstructions)}</span>}
                </div>
                <Icon name="arrow" />
                <div><small>After</small>
                  <span className={repaired ? 'proof-replace' : undefined}>{instructionText(result.after.deliveryInstructions)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        {(!result || notice) && <dl className="stored">
          <div><dt>Recipient</dt><dd>{String(stored.recipient)}</dd></div>
          <div><dt>Delivery instruction</dt><dd>{instructionText(stored.deliveryInstructions)}</dd></div>
        </dl>}
        {result && <div className="action-row">
          <button className="button primary" type="button" disabled={!baseline || pending} onClick={repair}>
            <Icon name="replay" />Replay with Repair
          </button>
        </div>}
      </section>}

      {route === 'lab' && result && <>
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
        onDomain={(domain) => { setMatrixDomain(domain); setEvidenceScope('matrix'); }}
        onPolicy={(policy) => { setMatrixPolicy(policy); setEvidenceScope('matrix'); }}
        onSelect={(selection) => { setSelectedClass(selection); setEvidenceScope('matrix'); }}
        onRun={(both) => dispatch({ action: 'matrix', domains: both ? ['order', 'billing'] : [matrixDomain], policy: matrixPolicy })}
        pending={activity?.pending ?? false} notice={activity?.domains.includes(matrixDomain) ? activity.notice : ''} run={matrixRun} runs={matrixRuns[matrixPolicy] ?? {}}
      />}

      <div hidden={route !== 'repair'}><RepairStudio
        onStart={() => {
          const id = ++nextRunId.current;
          studioRunId.current = id;
          setStudioRun(undefined);
          setEvidenceScope('studio');
          return id;
        }}
        onVerification={(id, result) => {
          if (id === studioRunId.current) setStudioRun(result);
        }}
      /></div>
      <div hidden={route !== 'sandbox'}><Sandbox onInspect={(selected) => {
        setSandboxRun(selected);
        setEvidenceScope('sandbox');
      }} /></div>
      {route === 'evidence' && <EvidenceVault loadCapture={evidenceScope === 'capture'} run={evidenceScope === 'studio' ? studioRun : evidenceScope === 'matrix' ? matrixRun : evidenceScope === 'sandbox' ? sandboxRun : run} />}
    </main>
    <footer><span>Old Tab</span><span>Verification runs in your browser</span></footer>
  </>;
}
