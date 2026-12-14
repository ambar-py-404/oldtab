import { Icon } from './icon.js';
import { useEffect, useState } from 'react';
import type { ReportEvidence } from './protocol.js';
import type { StudioResponse } from './studio-protocol.js';

export function useDownload(text: string): string | undefined {
  const [download, setDownload] = useState<string>();
  useEffect(() => {
    const href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    setDownload(href);
    return () => URL.revokeObjectURL(href);
  }, [text]);
  return download;
}

function VaultContents({ run }: { run: ReportEvidence }) {
  const [copyStatus, setCopyStatus] = useState('');
  const [inspect, setInspect] = useState(false);
  const [raw, setRaw] = useState(false);
  const evidence = run.evidence!;
  const bundleDownload = useDownload(evidence.bundle);
  const reportDownload = useDownload(run.canonical);
  const parity = {
    match: 'CLI and browser match',
    mismatch: 'CLI and browser mismatch',
    unrecorded: 'No committed CLI digest for this run',
    incomplete: 'Verification incomplete',
  }[evidence.parity];

  useEffect(() => {
    if (!copyStatus) return;
    const timer = window.setTimeout(() => setCopyStatus(''), 3000);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  async function copy(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(message);
    } catch {
      setCopyStatus('Clipboard unavailable. Select and copy the text below.');
    }
  }

  return <div className="vault">
    <section className="panel vault-parity" aria-labelledby="parity-title">
      <div className="vault-heading">
        <div><h2 id="parity-title">Report parity</h2>
          <p>{evidence.scope} · {run.report.counts.executed} executed · {run.report.counts.failed} failed</p>
        </div>
        <p className={'vault-verdict ' + evidence.parity} role="status">
          {evidence.parity === 'match' && <Icon name="lock" />}
          {evidence.parity === 'mismatch' && <Icon name="warning" />}{parity}</p>
      </div>
      <dl className="vault-digests">
        <div><dt>Committed CLI digest {evidence.recorded && <span>· {evidence.recorded.revision}</span>}</dt>
          <dd><code aria-label="Committed CLI digest">{evidence.recorded?.reportSha256 ?? 'Unavailable for this input'}</code></dd></div>
        <div><dt>Browser digest · fresh worker run</dt><dd><code aria-label="Browser digest">{run.digest}</code></dd></div>
      </dl>
      <div className="vault-meta"><span>Contract SHA-256</span><code>{run.report.contractSha256}</code></div>
    </section>

    <div className="vault-grid">
      <section className="panel vault-card" aria-labelledby="bundle-title">
        <h2 id="bundle-title">Evidence bundle</h2>
        <p>{evidence.witnessCount} witnesses · {evidence.proposalCount} recorded {evidence.proposalCount === 1 ? 'proposal' : 'proposals'} · {new Blob([evidence.bundle]).size.toLocaleString()} bytes</p>
        <dl className="vault-digests">
          <div><dt>Bundle SHA-256</dt><dd><code aria-label="Bundle SHA-256">{evidence.bundleSha256}</code></dd></div>
          <div><dt className="vault-digest-title">Download SHA-256
            <button className="vault-text-button" type="button" onClick={() => void copy(evidence.fileSha256, 'Download digest copied')}>Copy download digest</button>
          </dt><dd><code aria-label="Download SHA-256">{evidence.fileSha256}</code></dd></div>
        </dl>
        <div className="vault-actions">
          {bundleDownload && <a className="button primary" href={bundleDownload} download="oldtab-evidence.json"><Icon name="download" />Download evidence bundle</a>}
          <button className="button secondary" type="button" onClick={() => void copy(evidence.bundleSha256, 'Bundle digest copied')}><Icon name="copy" />Copy bundle digest</button>
          {reportDownload && <a className="button secondary" href={reportDownload} download={'oldtab-' + run.policy + '.json'}>Download canonical report</a>}
        </div>
        <details onToggle={(event) => setInspect(event.currentTarget.open)}>
          <summary>Inspect evidence JSON</summary>
          {inspect && <>
            <div className="viewer-tools">RFC 8785
              <button type="button" className="vault-text-button" aria-pressed={raw} onClick={() => setRaw(!raw)}>
                {raw ? 'Show formatted JSON' : 'Show canonical JSON'}
              </button>
            </div>
            <pre tabIndex={0} aria-label="Evidence JSON">{raw ? evidence.bundle : JSON.stringify(JSON.parse(evidence.bundle), null, 2)}</pre>
          </>}
        </details>
      </section>
      <section className="panel vault-card" aria-labelledby="snippet-title">
        <h2 id="snippet-title">Replay regression test</h2>
        <p>Requires a locally built Old Tab workspace. Use <strong>Node 24</strong> and run <code className="build-command">npm run build</code>.</p>
        <p>Save as <code>oldtab-regression.test.mjs</code> in the workspace and run <code>node --test oldtab-regression.test.mjs</code>.</p>
        <button className="button secondary" type="button" onClick={() => void copy(evidence.snippet, 'Node test copied')}><Icon name="copy" />Copy Node test</button>
        <pre className="vault-snippet" tabIndex={0} aria-label="Node replay test">{evidence.snippet}</pre>
      </section>
    </div>
    <p className="vault-copy" role="status" aria-atomic="true">{copyStatus}</p>
  </div>;
}

export function EvidenceVault({ run, loadCapture }: { run?: ReportEvidence | undefined; loadCapture: boolean }) {
  const [capture, setCapture] = useState<ReportEvidence>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (!loadCapture) return;
    const worker = new Worker(new URL('./studio.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<StudioResponse>) => {
      if (data.state === 'complete') setCapture(data.evidence);
      else setError(data.message);
      worker.terminate();
    };
    worker.onerror = () => { setError('The verifier worker stopped.'); worker.terminate(); };
    worker.postMessage(null);
    return () => worker.terminate();
  }, [loadCapture]);
  const selected = loadCapture ? capture : run;
  if (selected?.evidence) return <VaultContents key={selected.evidence.bundleSha256} run={selected} />;
  return <p className="vault-status" role="status">
    {error ? 'Verification incomplete · ' + error
      : loadCapture ? 'Replaying the recorded repair…'
      : 'Verification incomplete · run a replay or verify a frozen suite to collect evidence.'}
  </p>;
}
