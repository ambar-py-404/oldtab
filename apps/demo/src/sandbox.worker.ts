import { audit, canonicalize, sha256 } from '@oldtab/core';
import { reportEvidence } from './evidence-data.js';
import { prepareSandbox, sandboxAdapter } from './sandbox-model.js';
import type { SandboxInput } from './sandbox-model.js';
import type { ReportEvidence } from './protocol.js';

export type SandboxReply = { run: ReportEvidence } | { error: string };

self.addEventListener('message', async ({ data }: MessageEvent<SandboxInput>) => {
  try {
    const { contract, payload, clearBody, defaults } = prepareSandbox(data);
    const args = [data.mode, payload, clearBody, defaults] as const;
    const report = await audit(contract, sandboxAdapter(...args));
    if (report.verdict === 'error') {
      const failed = report.cases.find((entry) => entry.verdict === 'error');
      throw new Error(failed?.error ?? 'The audit did not complete.');
    }
    const literal = (value: unknown) => 'JSON.parse(' + JSON.stringify(canonicalize(value)) + ')';
    const snippet = [
      "import assert from 'node:assert/strict';",
      "import { test } from 'node:test';",
      "import { audit, sha256 } from '@oldtab/core';",
      '',
      'const adapterFor = ' + sandboxAdapter.toString() + ';',
      'const contract = ' + literal(contract) + ';',
      'const args = ' + literal(args) + ';',
      "test('reproduce the custom audit', async () => {",
      '  const report = await audit(contract, adapterFor(...args));',
      '  assert.equal(await sha256(report), ' + JSON.stringify(await sha256(report)) + ');',
      '});',
      '',
    ].join('\n');
    const run = await reportEvidence(contract, report, {
      name: 'custom', policy: { mode: data.mode }, snippet, scope: 'Custom sandbox',
    });
    self.postMessage({ run } satisfies SandboxReply);
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) } satisfies SandboxReply);
  }
});
