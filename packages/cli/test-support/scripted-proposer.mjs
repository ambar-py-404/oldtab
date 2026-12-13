import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const [, , mode, ...args] = process.argv;
const flag = (name) => args[args.indexOf(name) + 1];
assert.equal(args.includes('exec'), true);
assert.equal(flag('--sandbox'), 'read-only');
assert.equal(args.includes('--json'), true);
const schema = JSON.parse(readFileSync(flag('--output-schema'), 'utf8'));
assert.equal(schema.additionalProperties, false);
assert.equal(schema.properties.ops.items.additionalProperties, false);
const input = JSON.parse(readFileSync(0, 'utf8'));
const output = flag('--output-last-message');
const op = (path, value) => ({ op: 'replace', path, value });
const ops = [op('/missing', 'retain'), op('/objects', 'mergeLeaves'), op('/legacyDefaults', 'skipImplicit')];
if (mode === 'timeoutTree') {
  const helper = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 12000)'], { stdio: 'ignore', windowsHide: true });
  writeFileSync('helper.json', JSON.stringify({ pid: helper.pid }));
  await new Promise((done) => setTimeout(done, 12000));
}
if (mode === 'oversized') {
  writeFileSync(output, ' '.repeat(65537));
  process.exit(0);
}
if (mode === 'timeout') await new Promise((done) => setTimeout(done, 12000));
if (mode === 'processError') process.exit(19);
if (mode === 'recover' && input.attempt === 2) {
  assert.equal(input.counterexample.payload.failureClass, 'deliberate-clear');
  assert.equal(input.counterexample.payload.actual.present, true);
  // The second candidate relies on explicitEmpty being reset to the original baseline.
  assert.equal(input.baseline.explicitEmpty, 'write');
} else ops.push(op('/explicitEmpty', 'ignore'));
if (mode === 'bounds') ops[0] = op('/oracle', 'retain');
if (mode === 'duplicatePath') ops[1] = op('/missing', 'drop');
if (mode === 'wrongValue') ops[1] = op('/objects', 'retain');
if (mode === 'overBudget') ops.push(op('/objects', 'replace'));
const proposal = { schemaVersion: 'oldtab-repair/1', baselineSha256: mode === 'stale' ? '0'.repeat(64) : input.baselineSha256, ops };
const raw = JSON.stringify(proposal);
if (mode === 'limit') {
  writeFileSync(output, raw.padEnd(65536));
  process.exit(0);
}
writeFileSync(output, mode === 'malformed' ? '{"ops":' : mode === 'duplicate' ? '{"ops":[],' + raw.slice(1) : raw);
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 30, output_tokens: 8 } }));
