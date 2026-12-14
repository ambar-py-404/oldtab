#!/usr/bin/env node
import { fork } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { audit, canonicalize, parseJson, replay, validateAdapter, validateContract } from '@oldtab/core';
import type { AuditContract, AuditReport } from '@oldtab/core';
import { runRepair } from './repair.js';
import type { Proposer } from './codex.js';

const usage = 'Usage: oldtab audit|replay|repair --adapter <module> --contract <json> [--case <id>] [--format text|json] [--out <new-directory>]';

function argumentsFor(args: string[]) {
  const [command, ...rest] = args;
  if (command !== 'audit' && command !== 'replay' && command !== 'repair') throw new TypeError(usage);

  const { values, tokens } = parseArgs({
    args: rest,
    options: {
      adapter: { type: 'string' },
      contract: { type: 'string' },
      case: { type: 'string' },
      out: { type: 'string' },
      format: { type: 'string', default: 'text' },
    },
    tokens: true,
    strict: true,
  });
  const seen = new Set<string>();
  for (const token of tokens) {
    if (token.kind !== 'option') continue;
    if (seen.has(token.name)) throw new TypeError('Duplicate option --' + token.name);
    seen.add(token.name);
  }

  if (!values.adapter || !values.contract) throw new TypeError('--adapter and --contract are required');
  if (values.format !== 'text' && values.format !== 'json') throw new TypeError('--format must be text or json');
  if (command === 'replay' && !values.case) throw new TypeError('replay requires --case');
  if (command === 'repair' && (!values.out || values.case !== undefined || seen.has('format'))) {
    throw new TypeError('repair requires --out and does not accept --case or --format');
  }
  if (command !== 'repair' && values.out !== undefined) throw new TypeError('--out is only accepted by repair');
  if (command === 'audit' && values.case !== undefined) throw new TypeError('--case is only accepted by replay');
  return { command, adapter: values.adapter, contract: values.contract, caseId: values.case, format: values.format, out: values.out };
}

function textReport(report: AuditReport): string {
  const first = report.smallest.overall?.payload;
  const header = report.verdict.toUpperCase() + ' · ' + report.domain;
  const { passed, failed, errors, excluded } = report.counts;
  const summary = [passed + ' passed', failed + ' failed', errors + ' execution errors', excluded + ' excluded'].join(', ');
  const evidence = first ? [first.caseId + ' · ' + first.failureClass + ' · HTTP ' + first.status,
    first.invariantId + ' · SHA-256 ' + report.smallest.overall!.sha256] : [];
  return [header, summary, ...evidence].join('\n') + '\n';
}

async function auditModule(contract: AuditContract, moduleUrl: string, caseId?: string) {
  const module: Record<string, unknown> = await import(moduleUrl);
  const adapter = module.default;
  validateAdapter(adapter);
  return caseId === undefined ? audit(contract, adapter) : replay(contract, adapter, caseId);
}

interface AuditJob {
  contract: AuditContract;
  moduleUrl: string;
  caseId?: string | undefined;
}

type AuditReply = { report: AuditReport } | { error: string };
const workerFlag = '--oldtab-json-audit-worker';

function isolatedAudit(job: AuditJob): Promise<AuditReport> {
  return new Promise((resolveReport, reject) => {
    // Both child output descriptors go to diagnostics, including native writes to fd 1.
    const worker = fork(new URL(import.meta.url), [workerFlag], { stdio: ['ignore', 2, 2, 'ipc'] });
    let reply: AuditReply | undefined;
    worker.on('message', (message) => {
      if (message && typeof message === 'object' && 'type' in message
          && message.type === workerFlag && 'reply' in message) reply = message.reply as AuditReply;
    });
    worker.once('error', reject);
    worker.once('close', (code) => {
      if (code === 0 && reply && 'report' in reply) resolveReport(reply.report);
      else reject(new Error(reply && 'error' in reply ? reply.error : 'Adapter worker exited without a report (code ' + code + ')'));
    });
    worker.send(job);
  });
}

export async function runCli(args: string[], proposer?: Proposer): Promise<number> {
  try {
    const options = argumentsFor(args);
    const bytes = await readFile(resolve(options.contract));
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    const contract = validateContract(parseJson(text));
    const moduleUrl = pathToFileURL(resolve(options.adapter));
    if (options.command === 'repair') {
      const module: Record<string, unknown> = await import(moduleUrl.href);
      const candidate = module.default;
      validateAdapter(candidate);
      return await runRepair(contract, candidate, module, options.out!, proposer);
    }
    const report = options.format === 'json'
      ? await isolatedAudit({ contract, moduleUrl: moduleUrl.href, caseId: options.caseId })
      : await auditModule(contract, moduleUrl.href, options.caseId);
    process.stdout.write(options.format === 'json' ? canonicalize(report) : textReport(report));
    if (report.verdict === 'error') {
      for (const result of report.cases) {
        if (result.verdict === 'error') process.stderr.write('oldtab: ' + result.caseId + ': ' + result.error + '\n');
      }
      return 2;
    }
    return report.verdict === 'pass' ? 0 : 1;
  } catch (error) {
    process.stderr.write('oldtab: ' + (error instanceof Error ? error.message : String(error)) + '\n');
    return 2;
  }
}

const executable = process.argv[1];
if (executable && pathToFileURL(await realpath(executable)).href === import.meta.url) {
  if (process.send && process.argv[2] === workerFlag) {
    process.once('message', async ({ contract, moduleUrl, caseId }: AuditJob) => {
      let reply: AuditReply;
      try {
        reply = { report: await auditModule(contract, moduleUrl, caseId) };
      } catch (error) {
        reply = { error: error instanceof Error ? error.message : String(error) };
      }
      // Finish adapter diagnostics before ending this single-job worker with its IPC reply.
      await Promise.all([process.stdout, process.stderr].map((stream) =>
        new Promise<void>((done) => stream.write('', () => done()))));
      process.send!({ type: workerFlag, reply }, (error: Error | null) => process.exit(error ? 2 : 0));
    });
  } else {
    process.exitCode = await runCli(process.argv.slice(2));
  }
}
