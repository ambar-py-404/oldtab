import { fileURLToPath } from 'node:url';
import { runCli } from '../dist/index.js';

const [, , mode, ...args] = process.argv;
const child = fileURLToPath(new URL('./scripted-proposer.mjs', import.meta.url));
process.exitCode = await runCli(args, {
  origin: 'scripted-test',
  timeoutMs: mode === 'timeout' ? 300 : mode === 'timeoutTree' ? 1500 : 5000,
  command: process.execPath,
  prefix: [child, mode],
});
