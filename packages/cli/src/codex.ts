import { execFile } from 'node:child_process';

export interface Proposer {
  command: string;
  prefix?: string[];
  origin: 'codex' | 'scripted-test';
  timeoutMs: number;
}

export function liveProposer(): Proposer {
  return {
    command: process.env.OLDTAB_CODEX_EXECUTABLE ?? (process.platform === 'win32' ? 'codex.exe' : 'codex'),
    origin: 'codex', timeoutMs: 120000,
  };
}

function summarizeUsage(stdout: string): Record<string, number> | null {
  const usage: Record<string, number> = {};
  for (const line of stdout.split('\n')) {
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    if (event?.type !== 'turn.completed') continue;
    for (const key of ['input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_output_tokens']) {
      const value: unknown = event.usage?.[key];
      if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) usage[key] = value;
    }
  }
  return Object.keys(usage).length ? usage : null;
}

function failureReason(output: string): string {
  if (/unsupported model|model .*not supported|model_not_found/i.test(output)) return 'model unavailable';
  if (/not logged in|unauthorized|authentication|401 Unauthorized/i.test(output)) return 'authentication';
  if (/rate.limit|429|usage limit/i.test(output)) return 'rate or usage limit';
  if (/invalid schema|schema for response_format/i.test(output)) return 'output schema';
  if (/sandbox setup|sandbox.*failed|access is denied/i.test(output)) return 'sandbox access';
  if (/error sending request|connection refused|failed to connect/i.test(output)) return 'connection';
  return 'process';
}

export async function propose(
  proposer: Proposer, settings: { model: string; effort: string }, folder: string,
  schema: string, output: string, prompt: string,
): Promise<Record<string, number> | null> {
  const args = [
    ...proposer.prefix ?? [], '-a', 'never', 'exec', '--sandbox', 'read-only',
    '--skip-git-repo-check', '--ephemeral', '--json', '--model', settings.model,
    '-c', 'model_reasoning_effort="' + settings.effort + '"',
    '--output-schema', schema, '--output-last-message', output, '-',
  ];
  return new Promise((resolve, reject) => {
    const child = execFile(proposer.command, args, {
      cwd: folder, timeout: Math.min(proposer.timeoutMs, 120000), maxBuffer: 2 * 1024 * 1024,
      windowsHide: true, killSignal: 'SIGKILL',
    }, (error, stdout, stderr) => {
      if (!error) resolve(summarizeUsage(stdout));
      else if (error.killed) reject(new Error('Codex proposal process timed out or exceeded its output limit'));
      else if (error.code === 'ENOENT') reject(new Error('Codex executable was unavailable'));
      else reject(new Error('Codex proposal process exited with code ' + error.code + ' (' + failureReason(stderr + stdout) + ')'));
    });
    child.stdin?.on('error', () => { /* execFile reports the process failure. */ });
    child.stdin?.end(prompt, 'utf8');
  });
}
