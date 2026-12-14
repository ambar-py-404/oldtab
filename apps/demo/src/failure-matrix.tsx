import { Flap } from './motion.js';
import { useRef } from 'react';
import { Icon } from './icon.js';
import type { AuditReport, Observation, Witness } from '@oldtab/core';
import { domainNames, policyNames } from './protocol.js';
import type { Domain, MatrixRun, Policy } from './protocol.js';
import { Code } from './code.js';

const domains: Domain[] = ['order', 'billing'];
const policies: Policy[] = ['baseline', 'naive', 'repaired'];
const shortNames = { baseline: 'Baseline', naive: 'Naive Trap', repaired: 'Reference' };

const classes = [
  { id: 'omission', prefix: 'omit', title: 'Omitted field clobber' },
  { id: 'nested-wipe', prefix: 'nested', title: 'Nested partial wipe' },
  { id: 'stale-default', prefix: 'default', title: 'Stale default reset' },
  { id: 'deliberate-clear', prefix: 'clear', title: 'Deliberate clear' },
] as const;

type CaseClass = (typeof classes)[number];
export type SelectedClass = CaseClass['id'];

const countLabels = {
  enumerated: 'Enumerated cases', executed: 'Executed cases', passed: 'Passed cases',
  failed: 'Failed cases', errors: 'Execution errors', excluded: 'Excluded cases',
} as const;

function classScope(report: AuditReport, kind: CaseClass) {
  const prefix = report.domain + '-' + kind.prefix;
  const matches = (id: string) => id === prefix || id.startsWith(prefix + '-');
  const cases = report.cases.filter(({ caseId }) => matches(caseId));
  const exclusions = report.exclusions.filter(({ id }) => matches(id));
  const counts = {
    enumerated: cases.length + exclusions.length,
    executed: cases.length,
    passed: cases.filter(({ verdict }) => verdict === 'pass').length,
    failed: cases.filter(({ verdict }) => verdict === 'fail').length,
    errors: cases.filter(({ verdict }) => verdict === 'error').length,
    excluded: exclusions.length,
  };
  return {
    counts, exclusions,
    witness: report.smallest.byClass[kind.id] ?? report.witnesses.find(({ payload }) => matches(payload.caseId)),
    error: cases.find((result) => result.verdict === 'error')?.error,
    verdict: counts.errors ? 'Error' : counts.failed ? 'Fail' : counts.executed ? 'Pass' : 'Pending',
  };
}

function observation(entry: Observation): string {
  return entry.present ? JSON.stringify(entry.value) : 'Field absent';
}

function WitnessDetail({ witness }: { witness: Witness }) {
  const { payload } = witness;
  return <>
    <div className="matrix-witness">
      <h3>Smallest witness</h3>
      <span className="http">{payload.status}{payload.status === 200 ? ' OK' : ''}</span>
    </div>
    <dl className="matrix-facts">
      <div><dt>Case ID</dt><dd><code aria-label="Witness case ID">{payload.caseId}</code></dd></div>
      <div><dt>JSON Pointer</dt><dd><code aria-label="Witness pointer">{payload.pointer}</code></dd></div>
      <div><dt>Expected</dt><dd><code>{observation(payload.expected)}</code></dd></div>
      <div><dt>Actual</dt><dd><code>{observation(payload.actual)}</code></dd></div>
    </dl>
    <div className="matrix-digest"><span>Witness SHA-256</span><code aria-label="Witness SHA-256">{witness.sha256}</code></div>
    <div className="request-line"><span>{payload.request.method}</span> {payload.request.path}</div>
    <div className="code-grid">
      <Code title="Request payload" data={payload.request.body} />
      <Code title="Before storage" data={payload.before} />
      <Code title="After storage" data={payload.after} />
    </div>
    <Code title="Request headers" data={payload.request.headers} />
  </>;
}

interface MatrixProps {
  domain: Domain;
  policy: Policy;
  selected: SelectedClass;
  onDomain(domain: Domain): void;
  onPolicy(policy: Policy): void;
  onSelect(selected: SelectedClass): void;
  onRun(both: boolean): void;
  pending: boolean;
  notice: string;
  runs: Partial<Record<Domain, MatrixRun>>;
  run: MatrixRun | undefined;
}

export function FailureMatrix({ domain, policy, selected, onDomain, onPolicy, onSelect, onRun, pending, notice, run, runs }: MatrixProps) {
  const policySelect = useRef<HTMLSelectElement>(null);
  const report = run?.report;
  const rows = classes.map((kind) => ({ ...kind, scope: report && classScope(report, kind) }));
  const current = rows.find((row) => row.id === selected);
  const scope = current?.scope;

  return <>
    <section className="panel matrix" aria-label="Frozen suite">
      <h2>Frozen suite</h2>
      <div className="matrix-controls">
        <label>Domain
          <select value={domain} onChange={(event) => onDomain(event.target.value as Domain)}>
            {Object.entries(domainNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <div className="policy-picker">
          <label htmlFor="policy">Policy</label>
          <div className="segments">
            {policies.map((id) => id === policy
              ? <select key="policy" ref={policySelect} id="policy" value={policy} aria-label="Policy" onChange={(event) => onPolicy(event.target.value as Policy)}>
                  {policies.map((item) => <option key={item} value={item} aria-label={policyNames[item]}>{shortNames[item]}</option>)}
                </select>
              : <button type="button" key={id} onClick={() => {
                  onPolicy(id);
                  policySelect.current?.focus();
                }}>{shortNames[id]}</button>)}
          </div>
        </div>
        <div className="matrix-actions">
          <button className="button primary" type="button" disabled={pending} onClick={() => onRun(false)}><Icon name="play" />Run selected domain</button>
          <button className="button secondary" type="button" disabled={pending} onClick={() => onRun(true)}>Run both domains</button>
        </div>
      </div>

      <div className="matrix-summary">
        <p role="status" aria-atomic="true">{pending ? 'Running the verifier…' : notice}</p>
        {report && <p>{domain === 'order' ? 'Order' : 'Billing'} · <Flap value={report.counts.executed} /> executed <span>·</span> <Flap value={report.counts.failed} /> failed <span>·</span> <Flap value={report.counts.excluded} /> excluded</p>}
      </div>

      <table aria-label="Failure classes">
        <thead><tr>
          <th scope="col">Failure class</th>
          {domains.map((id) => <th key={id} scope="col" aria-label={domainNames[id]}>
            {id === 'order' ? 'Order' : 'Billing'}
          </th>)}
        </tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={row.id} data-selected={selected === row.id}>
            <th scope="row"><button type="button" className="matrix-cell" aria-pressed={selected === row.id}
              onClick={() => onSelect(row.id)}>{row.title}</button></th>
            {domains.map((id) => {
              const other = runs[id];
              const cell = other && classScope(other.report, row);
              const verdict = cell?.verdict ?? 'Pending';
              const count = cell?.counts.executed ?? '—';
              return <td key={id}>
                <button type="button" aria-pressed={domain === id && selected === row.id}
                  aria-label={domainNames[id] + ' · ' + verdict + ' · ' + count + ' executed'}
                  onClick={() => {
                    if (id !== domain) onDomain(id);
                    onSelect(row.id);
                  }}>
                  <span key={verdict} className={'matrix-verdict ' + verdict.toLowerCase()}>
                    {verdict}{id !== domain && <span className="sr"> in {domainNames[id]}</span>}
                  </span>
                  <span className="matrix-number">{count}<span> executed</span></span>
                </button>
              </td>;
            })}
          </tr>
        ))}</tbody>
      </table>
    </section>

    <section key={domain + policy + selected} className="panel matrix-detail" aria-label="Case evidence">
      <div className="eyebrow">{domainNames[domain]} · {shortNames[policy]}</div>
      <h2>{current?.title}</h2>
      {scope ? <>
        <dl className="matrix-counts">{Object.entries(countLabels).map(([key, label]) => (
          <div key={key}><dt>{label}</dt><dd aria-label={label}>{scope.counts[key as keyof typeof scope.counts]}</dd></div>
        ))}</dl>
        {scope.error && <p className="matrix-verdict error">{scope.error}</p>}
        {scope.witness ? <WitnessDetail key={scope.witness.sha256} witness={scope.witness} />
          : scope.verdict === 'Pass' ? <p className="matrix-verdict pass">All cases in this class passed.</p> : null}
        {scope.exclusions.length > 0 && <details>
          <summary>Excluded cases</summary>
          <ul>{scope.exclusions.map(({ id, reason }) => <li key={id}><code>{id}</code> · {reason}</li>)}</ul>
        </details>}
      </> : <p className="empty">Run this domain with the selected policy to inspect its cases.</p>}
    </section>
  </>;
}
