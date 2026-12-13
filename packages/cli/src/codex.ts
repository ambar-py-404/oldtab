import { execFile, spawn } from 'node:child_process';
import { join } from 'node:path';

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
    const windows = process.platform === 'win32';
    const child = spawn(proposer.command, args, { cwd: folder, detached: !windows, windowsHide: true });
    const limit = 2 * 1024 * 1024;
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let stopping = false;
    let startupError: NodeJS.ErrnoException | undefined;

    async function stop(reason: string) {
      if (stopping) return;
      stopping = true;
      clearTimeout(timer);
      try {
        if (child.pid !== undefined) {
          if (windows) {
            await new Promise<void>((done, fail) => {
              const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');
              execFile(taskkill, ['/PID', String(child.pid), '/T', '/F'],
                { windowsHide: true, timeout: 5000 }, (error) => error ? fail(error) : done());
            });
          } else {
            process.kill(-child.pid, 'SIGKILL');
          }
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ESRCH' && child.exitCode === null) {
          child.kill('SIGKILL');
          reason += ' (process tree cleanup failed)';
        }
      } finally {
        child.stdin.destroy();
        child.stdout.destroy();
        child.stderr.destroy();
      }
      reject(new Error(reason));
    }

    const timer = setTimeout(() => void stop('Codex proposal process timed out'), Math.min(proposer.timeoutMs, 120000));
    function capture(target: Buffer[]) {
      let bytes = 0;
      return (chunk: Buffer) => {
        if (stopping) return;
        bytes += chunk.length;
        if (bytes > limit) void stop('Codex proposal process exceeded its output limit');
        else target.push(chunk);
      };
    }
    child.stdout.on('data', capture(stdout));
    child.stderr.on('data', capture(stderr));
    child.on('error', (error) => { startupError = error; });
    child.on('close', (code, signal) => {
      if (stopping) return;
      clearTimeout(timer);
      const output = Buffer.concat(stdout).toString('utf8');
      if (code === 0 && !startupError) resolve(summarizeUsage(output));
      else if (startupError?.code === 'ENOENT') reject(new Error('Codex executable was unavailable'));
      else reject(new Error('Codex proposal process exited with code ' + (code ?? signal ?? startupError?.code)
        + ' (' + failureReason(Buffer.concat(stderr).toString('utf8') + output) + ')'));
    });
    child.stdin.on('error', () => { /* The child exit reports the process failure. */ });
    child.stdin.end(prompt, 'utf8');
  });
}
