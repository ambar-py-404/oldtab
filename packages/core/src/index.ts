import { canonicalBytes, canonicalize, cloneJson, isObject, sha256 } from './json.js';
import type { JsonObject, JsonValue } from './json.js';
import { changedStorageLeaves, checkInvariants, expectedRecord } from './oracle.js';
import type {
  AuditCase, AuditContract, AuditReport, CaseExecution, OldTabAdapter, OldTabRequest, Witness, WitnessPayload,
} from './types.js';

export { canonicalBytes, canonicalize, parseJson, sha256 } from './json.js';
export type { JsonObject, JsonValue } from './json.js';
export type * from './types.js';

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function httpStatus(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 599;
}

function validateCase(value: unknown): value is AuditCase {
  return isObject(value) && nonempty(value.id) && (value.domain === undefined || nonempty(value.domain))
    && nonempty(value.clientVersion) && nonempty(value.serverVersion)
    && httpStatus(value.expectedStatus) && isObject(value.seed) && Array.isArray(value.edit)
    && value.edit.every((edit: unknown) => isObject(edit) && nonempty(edit.path)
      && ((edit.op === 'set' && Object.hasOwn(edit, 'value'))
        || (edit.op === 'remove' && !Object.hasOwn(edit, 'value'))));
}

/** Validate an external contract and detach it from its caller's mutable inputs. */
export function validateContract(input: unknown): AuditContract {
  const value = cloneJson(input);
  if (!isObject(value) || !nonempty(value.domain) || !Array.isArray(value.cases) || !Array.isArray(value.exclusions)) {
    throw new TypeError('Expected a contract with a domain, ordered cases and exclusions');
  }
  if (!value.cases.length) throw new TypeError('The audit suite is empty');
  if (value.legacyDefaults !== undefined
      && (!isObject(value.legacyDefaults) || !Object.values(value.legacyDefaults).every(isObject))) {
    throw new TypeError('Expected legacy defaults keyed by client version');
  }
  const ids = new Set<string>();
  const addId = (id: string): void => {
    if (ids.has(id)) throw new TypeError('Duplicate case ID: ' + id);
    ids.add(id);
  };
  const inputs = new Set<string>();
  for (const testCase of value.cases) {
    if (!validateCase(testCase)) throw new TypeError('Invalid audit case');
    addId(testCase.id);
    const key = canonicalize([testCase.domain ?? value.domain, testCase.seed, testCase.clientVersion, testCase.serverVersion, testCase.edit]);
    if (inputs.has(key)) throw new TypeError('Duplicate case input: ' + testCase.id);
    inputs.add(key);
  }
  for (const exclusion of value.exclusions) {
    if (!isObject(exclusion) || !nonempty(exclusion.id) || !nonempty(exclusion.reason)) {
      throw new TypeError('An exclusion requires an ID and reason');
    }
    addId(exclusion.id);
  }
  return value as unknown as AuditContract;
}

/** Modules can be class instances, but all three adapter operations must exist. */
export function validateAdapter(value: unknown): asserts value is OldTabAdapter {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
    throw new TypeError('Expected an adapter with read, serialize and apply methods');
  }
  for (const operation of ['read', 'serialize', 'apply']) {
    if (typeof Reflect.get(value, operation) !== 'function') throw new TypeError('Missing adapter operation: ' + operation);
  }
}

function inputFingerprint(value: JsonValue): string {
  const state: (string | boolean)[] = [];
  function visit(node: JsonValue): void {
    if (node === null || typeof node !== 'object') return;
    state.push(Object.isExtensible(node), Object.getPrototypeOf(node) === null);
    for (const key of Object.keys(node).sort()) {
      const property = Object.getOwnPropertyDescriptor(node, key)!;
      state.push(key, property.writable === true, property.configurable === true);
      visit(property.value as JsonValue);
    }
  }
  // The encoder checks prototypes, accessors, cycles and hidden properties before traversal.
  const json = canonicalize(value);
  visit(value);
  return json + '\n' + JSON.stringify(state);
}

async function invoke<T>(label: string, input: T, run: (isolated: T) => unknown): Promise<JsonValue> {
  const isolated = cloneJson(input);
  const before = inputFingerprint(isolated);
  try {
    return cloneJson(await run(isolated as T));
  } catch (error) {
    throw new Error(label + ': ' + (error instanceof Error ? error.message : String(error)));
  } finally {
    let after: string | undefined;
    try { after = inputFingerprint(isolated); } catch { /* Invalid JSON signals a mutation. */ }
    if (after !== before) throw new TypeError(label + ' attempted to mutate its input');
  }
}

function validRequest(value: JsonValue): value is JsonObject & OldTabRequest {
  return isObject(value) && nonempty(value.method) && typeof value.path === 'string'
    && value.path.startsWith('/') && isObject(value.headers) && Object.values(value.headers).every((v) => typeof v === 'string')
    && Object.hasOwn(value, 'body');
}

async function execute(testCase: AuditCase, adapter: OldTabAdapter, expected: JsonObject): Promise<CaseExecution> {
  const view = await invoke('read', testCase.seed, (record) => adapter.read(record, testCase.clientVersion));
  const request = await invoke('serialize', { view, edit: testCase.edit }, (input) =>
    adapter.serialize(input.view, input.edit, testCase.clientVersion));
  if (!validRequest(request)) throw new TypeError('serialize returned an invalid request');

  const context = { record: testCase.seed, request, serverVersion: testCase.serverVersion };
  const response = await invoke('apply', context, (input) => adapter.apply(input));
  if (!isObject(response) || !httpStatus(response.status) || !isObject(response.record)) {
    throw new TypeError('apply returned an invalid response');
  }
  return {
    request, status: response.status, before: testCase.seed,
    after: response.record as JsonObject, expectedRecord: expected,
  };
}

interface RankedWitness {
  witness: Witness;
  edits: number;
  leaves: number;
  requestBytes: number;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function compareWitnesses(a: RankedWitness, b: RankedWitness): number {
  return a.edits - b.edits || a.leaves - b.leaves || a.requestBytes - b.requestBytes
    || compareText(a.witness.payload.caseId, b.witness.payload.caseId)
    || compareText(a.witness.payload.invariantId, b.witness.payload.invariantId);
}

async function run(contract: AuditContract, adapter: OldTabAdapter, caseId?: string): Promise<AuditReport> {
  const validated = validateContract(contract);
  validateAdapter(adapter);
  const selected = caseId === undefined ? validated.cases : validated.cases.filter((testCase) => testCase.id === caseId);
  if (!selected.length) throw new TypeError('Unknown case ID: ' + caseId);

  // Prepare the independent oracle before any adapter operation runs.
  const expectations = validated.cases.map((testCase) => [testCase.id, expectedRecord(testCase)] as const);
  const expected = new Map(expectations);
  const contractSha256 = await sha256(validated);
  const exclusions = caseId === undefined ? validated.exclusions : [];
  const cases: AuditReport['cases'] = [];
  const counts = {
    enumerated: selected.length + exclusions.length, executed: 0, passed: 0,
    failed: 0, errors: 0, excluded: exclusions.length,
  };
  const ranked: RankedWitness[] = [];

  for (const testCase of selected) {
    counts.executed++;
    try {
      const execution = await execute(testCase, adapter, expected.get(testCase.id)!);
      const defaults = validated.legacyDefaults;
      const declared = defaults && Object.hasOwn(defaults, testCase.clientVersion) ? defaults[testCase.clientVersion] : undefined;
      const failures = checkInvariants(testCase, execution, declared ?? {});
      const leaves = failures.length ? changedStorageLeaves(execution.before, execution.after) : 0;
      const requestBytes = failures.length ? canonicalBytes(execution.request).length : 0;
      const entries = await Promise.all(failures.map(async (failure) => {
        const payload: WitnessPayload = {
          formatVersion: 'oldtab-witness/1', domain: testCase.domain ?? validated.domain, caseId: testCase.id, contractSha256,
          clientVersion: testCase.clientVersion, serverVersion: testCase.serverVersion, edit: testCase.edit,
          request: execution.request, status: execution.status, before: execution.before, after: execution.after,
          ...failure,
        };
        return {
          witness: { payload, sha256: await sha256(payload) }, edits: testCase.edit.length,
          leaves, requestBytes,
        };
      }));
      ranked.push(...entries);
      cases.push({ caseId: testCase.id, verdict: failures.length ? 'fail' : 'pass', execution });
      if (failures.length) counts.failed++;
      else counts.passed++;
    } catch (error) {
      counts.errors++;
      cases.push({ caseId: testCase.id, verdict: 'error', error: error instanceof Error ? error.message : String(error) });
    }
  }

  const witnesses = ranked.sort(compareWitnesses).map((entry) => entry.witness);
  const byClass: AuditReport['smallest']['byClass'] = {};
  for (const witness of witnesses) byClass[witness.payload.failureClass] ??= witness;
  return {
    formatVersion: 'oldtab-report/1', domain: validated.domain, contractSha256,
    verdict: counts.errors ? 'error' : counts.failed ? 'fail' : 'pass',
    counts, exclusions, cases, witnesses, smallest: { overall: witnesses[0] ?? null, byClass },
  };
}

export function audit(contract: AuditContract, adapter: OldTabAdapter): Promise<AuditReport> {
  return run(contract, adapter);
}

export function replay(contract: AuditContract, adapter: OldTabAdapter, caseId: string): Promise<AuditReport> {
  return run(contract, adapter, caseId);
}

export { compareEvidence, createEvidenceBundle } from './evidence.js';
export type { EvidenceBundle, RecordedReport } from './evidence.js';
