import { canonicalize, cloneJson, isObject } from './json.js';
import type { JsonObject, JsonValue } from './json.js';
import type { AuditCase, CaseExecution, FailureClass, Observation } from './types.js';

interface Failure {
  invariantId: string;
  pointer: string;
  failureClass: FailureClass;
  expected: Observation;
  actual: Observation;
}

const absent: Observation = { present: false };
const present = (value: JsonValue): Observation => ({ present: true, value });
const same = (a: JsonValue, b: JsonValue) => canonicalize(a) === canonicalize(b);
const object = (value: JsonValue): value is JsonObject => isObject(value);

function child(value: JsonValue, key: string): Observation {
  if (object(value) && Object.hasOwn(value, key)) return present(value[key]!);
  return absent;
}

function pathParts(pointer: string): string[] {
  if (!pointer.startsWith('/') || /~(?:[^01]|$)/.test(pointer)) {
    throw new TypeError('Invalid JSON Pointer: ' + pointer);
  }
  return pointer.slice(1).split('/').map((part) => part.replaceAll('~1', '/').replaceAll('~0', '~'));
}

const escapePart = (part: string) => part.replaceAll('~', '~0').replaceAll('/', '~1');
const covers = (parent: string, path: string) => parent === path || path.startsWith(parent + '/');

export function expectedRecord(testCase: AuditCase): JsonObject {
  const expected = cloneJson(testCase.seed) as JsonObject;
  const edited: string[] = [];
  for (const edit of testCase.edit) {
    const parts = pathParts(edit.path);
    const leaf = parts.pop()!;
    if (edited.some((path) => covers(path, edit.path) || covers(edit.path, path))) {
      throw new TypeError('Overlapping edit paths: ' + edit.path);
    }
    edited.push(edit.path);
    let target = expected;
    for (const part of parts) {
      const observation = child(target, part);
      if (!observation.present || !object(observation.value)) {
        throw new TypeError('Edit parent is not an object: ' + edit.path);
      }
      target = observation.value;
    }
    if (edit.op === 'remove') delete target[leaf];
    else Object.defineProperty(target, leaf, {
      value: cloneJson(edit.value), enumerable: true, writable: true, configurable: true,
    });
  }
  return expected;
}

function differences(
  expected: Observation,
  actual: Observation,
  pointer: string,
  emit: (expected: Observation, actual: Observation, pointer: string) => void,
): void {
  if (expected.present && actual.present && object(expected.value) && object(actual.value)) {
    const want = expected.value;
    const got = actual.value;
    for (const key of [...new Set([...Object.keys(want), ...Object.keys(got)])].sort()) {
      differences(child(want, key), child(got, key), pointer + '/' + escapePart(key), emit);
    }
  } else if (expected.present !== actual.present || (expected.present && actual.present && !same(expected.value, actual.value))) {
    emit(expected, actual, pointer);
  }
}

function terminalLeaves(value: JsonValue): number {
  if (!object(value)) return 1;
  const leaves = Object.values(value);
  return leaves.length ? leaves.reduce<number>((sum, child) => sum + terminalLeaves(child), 0) : 1;
}

export function changedStorageLeaves(before: JsonObject, after: JsonObject): number {
  let total = 0;
  differences(present(before), present(after), '', (left, right) => {
    if (left.present && right.present && !object(left.value) && !object(right.value)) {
      total++;
      return;
    }
    if (left.present) total += terminalLeaves(left.value);
    if (right.present) total += terminalLeaves(right.value);
  });
  return total;
}

function classify(
  testCase: AuditCase, execution: CaseExecution, defaults: JsonObject, intended: boolean,
  expected: Observation, actual: Observation, pointer: string,
): FailureClass {
  const parts = pathParts(pointer);
  const top = parts[0]!;
  let requestValue = present(execution.request.body);
  for (const part of parts) {
    if (!requestValue.present) break;
    requestValue = child(requestValue.value, part);
  }

  if (intended && testCase.clientVersion === 'v2' && expected.present
      && (expected.value === '' || expected.value === null) && requestValue.present
      && same(requestValue.value, expected.value)) return 'deliberate-clear';
  if (!intended && expected.present) {
    if (parts.length === 1 && !requestValue.present && !actual.present) return 'omission';
    if (parts.length > 1 && !requestValue.present && child(execution.request.body, top).present
        && !actual.present) return 'nested-wipe';
    const declared = child(defaults, top);
    if (parts.length === 1 && declared.present && requestValue.present && actual.present
        && same(declared.value, requestValue.value) && same(declared.value, actual.value)) return 'stale-default';
  }
  return 'unclassified';
}

export function checkInvariants(testCase: AuditCase, execution: CaseExecution, defaults: JsonObject): Failure[] {
  const failures: Failure[] = [];
  if (execution.status !== testCase.expectedStatus) {
    failures.push({
      invariantId: 'status', pointer: '', failureClass: 'unclassified',
      expected: present(testCase.expectedStatus), actual: present(execution.status),
    });
  }
  function recordFailure(expected: Observation, actual: Observation, pointer: string): void {
    const expectedMap = expected.present && object(expected.value) ? expected.value : undefined;
    const actualMap = actual.present && object(actual.value) ? actual.value : undefined;
    const keys = Object.keys(expectedMap ?? actualMap ?? {}).sort();
    if (keys.length) {
      for (const key of keys) recordFailure(
        expectedMap ? child(expectedMap, key) : absent,
        actualMap ? child(actualMap, key) : absent,
        pointer + '/' + escapePart(key),
      );
      if (expectedMap ? !actual.present : !expected.present) return;
    }
    const intended = testCase.edit.some(({ path }) => covers(path, pointer) || covers(pointer, path));
    failures.push({
      invariantId: (intended ? 'intended-write:' : 'preserve:') + pointer,
      pointer, expected, actual,
      failureClass: classify(testCase, execution, defaults, intended, expected, actual, pointer),
    });
  }
  differences(present(execution.expectedRecord), present(execution.after), '', recordFailure);
  return failures;
}
