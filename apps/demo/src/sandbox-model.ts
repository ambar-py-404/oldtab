import { parseJson } from '@oldtab/core';
import type { AuditContract, JsonObject, JsonValue, OldTabAdapter, SemanticEdit } from '@oldtab/core';

export const modes = {
  overwrite: ['Full Overwrite', 'Replace the entire stored record with the request body. Omitted fields disappear.'],
  shallow: ['Shallow Merge', 'Keep omitted top-level fields and replace each object the request includes.'],
  naive: ['Naive Ignore-Empty', 'Merge nested objects and skip declared stale defaults, but ignore empty strings and null, even for deliberate clears.'],
  deep: ['Safe Deep Merge', 'Merge nested objects, skip declared stale defaults, and write explicit empty strings and null.'],
} as const;
export type SandboxMode = keyof typeof modes;
export interface SandboxInput {
  record: string;
  payload: string;
  defaults: string;
  path: string;
  clear: 'empty' | 'null';
  mode: SandboxMode;
}

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function readObject(text: string): JsonObject {
  const json = parseJson(text);
  if (!isObject(json)) throw new Error('Enter a JSON object at the root.');
  return json;
}

function escapeKey(key: string) {
  return key.replaceAll('~', '~0').replaceAll('/', '~1');
}

export function clearPath(record: JsonObject, path: string): string[] {
  if (!path.startsWith('/') || /~(?:[^01]|$)/.test(path)) {
    throw new Error('Enter a JSON Pointer such as /settlement/note.');
  }
  const parts = path.slice(1).split('/').map((key) => key.replaceAll('~1', '/').replaceAll('~0', '~'));
  let target: JsonValue = record;
  for (const key of parts) {
    if (!isObject(target) || !Object.hasOwn(target, key)) throw new Error('Choose an existing field inside an object. Arrays are whole values.');
    target = target[key]!;
  }
  return parts;
}

export function prepareSandbox(input: SandboxInput) {
  const seed = readObject(input.record);
  const payload = readObject(input.payload);
  const defaults = readObject(input.defaults);
  if (Object.values(defaults).some((value) => typeof value !== 'string')) {
    throw new Error('Legacy defaults must map top-level keys to enum strings.');
  }
  function edits(body: JsonObject, prior: JsonObject, path: string): SemanticEdit[] {
    return Object.entries(body).flatMap(([key, value]): SemanticEdit[] => {
      if (!path && Object.hasOwn(defaults, key) && defaults[key] === value) return [];
      const pointer = path + '/' + escapeKey(key);
      const previous = Object.hasOwn(prior, key) ? prior[key] : undefined;
      if (isObject(value) && isObject(previous)) return edits(value, previous, pointer);
      return [{ op: 'set', path: pointer, value }];
    });
  }
  const common = { seed, expectedStatus: 200, serverVersion: 'v2' };
  const cases: AuditContract['cases'][number][] = [
    { ...common, id: 'custom-legacy-update', clientVersion: 'v1', edit: edits(payload, seed, '') },
  ];
  const clearBody = input.path === '' ? null : clearPath(seed, input.path)
    .reduceRight<JsonValue>((value, key) => ({ [key]: value }), input.clear === 'null' ? null : '') as JsonObject;
  if (clearBody) cases.push({ ...common, id: 'custom-deliberate-clear', clientVersion: 'v2',
    edit: [{ op: 'set', path: input.path, value: input.clear === 'null' ? null : '' }] });
  const contract = { domain: 'Custom Sandbox', cases, exclusions: [], legacyDefaults: { v1: defaults } };
  return { contract, payload, clearBody, defaults };
}

// Keep the adapter self-contained so the generated Node test can use the exact same implementation.
export function sandboxAdapter(mode: SandboxMode, legacyBody: JsonObject, clearBody: JsonObject | null, defaults: JsonObject): OldTabAdapter {
  function object(value: unknown): value is JsonObject {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  function merge(record: Readonly<JsonObject>, body: JsonObject): JsonObject {
    const next = { ...record };
    for (const [key, value] of Object.entries(body)) {
      if (mode === 'naive' && (value === '' || value === null)) continue;
      const previous = Object.hasOwn(record, key) ? record[key] : undefined;
      Object.defineProperty(next, key, {
        value: object(value) ? merge(object(previous) ? previous : {}, value) : value,
        enumerable: true, writable: true, configurable: true,
      });
    }
    return next;
  }
  return {
    read: () => null,
    serialize: (_view, _edit, version) => ({
      method: 'PATCH', path: '/custom-record', headers: { 'x-client-version': version },
      body: version === 'v1' ? legacyBody : clearBody,
    }),
    apply: ({ record, request }) => {
      const body = request.body as JsonObject;
      if (mode === 'overwrite') return { status: 200, record: body };
      if (mode === 'shallow') return { status: 200, record: { ...record, ...body } };
      const legacy = request.headers['x-client-version'] === 'v1';
      const edits = Object.fromEntries(Object.entries(body).filter(([key, value]) =>
        !legacy || !Object.hasOwn(defaults, key) || value !== defaults[key]));
      return { status: 200, record: merge(record, edits) };
    },
  };
}
