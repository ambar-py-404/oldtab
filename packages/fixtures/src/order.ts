import type { JsonObject, OldTabAdapter, OldTabRequest, OldTabResponse, SemanticEdit } from '@oldtab/core';

const orderPath = '/orders/1';

function fieldsFor(version: string): readonly string[] {
  if (version === 'v1') return ['recipient'];
  if (version === 'v2') return ['recipient', 'deliveryInstructions'];
  throw new TypeError('Unsupported Order client version');
}

function select(record: Readonly<JsonObject>, fields: readonly string[]): JsonObject {
  const result: JsonObject = {};
  for (const field of fields) {
    if (Object.hasOwn(record, field)) result[field] = record[field]!;
  }
  return result;
}

function read(record: Readonly<JsonObject>, version: string): JsonObject {
  return select(record, fieldsFor(version));
}

function serialize(view: JsonObject, edit: readonly SemanticEdit[], version: string): OldTabRequest {
  const fields = fieldsFor(version);
  // The old form submits its full projection. The current form submits only edits.
  const body = version === 'v1' ? select(view, fields) : {};
  for (const operation of edit) {
    const field = fields.find((name) => operation.path === '/' + name);
    if (!field || operation.op !== 'set') throw new TypeError('Edit cannot be expressed by this Order client');
    body[field] = operation.value;
  }
  return { method: 'PUT', path: orderPath, headers: { 'content-type': 'application/json', 'x-client-version': version }, body };
}

function apply(
  input: Parameters<OldTabAdapter['apply']>[0], retainOmitted: boolean,
): OldTabResponse {
  const { record, request, serverVersion } = input;
  const version = request.headers['x-client-version'];
  if (serverVersion !== 'v2' || (version !== 'v1' && version !== 'v2')
      || request.path !== orderPath || request.method !== 'PUT'
      || request.headers['content-type'] !== 'application/json'
      || request.body === null || typeof request.body !== 'object' || Array.isArray(request.body)) {
    return { status: 400, record: { ...record } };
  }
  const patch = select(request.body, fieldsFor(version));
  if (Object.keys(patch).length !== Object.keys(request.body).length
      || (Object.hasOwn(patch, 'recipient') && typeof patch.recipient !== 'string')
      || (Object.hasOwn(patch, 'deliveryInstructions')
        && typeof patch.deliveryInstructions !== 'string' && patch.deliveryInstructions !== null)) {
    return { status: 400, record: { ...record } };
  }
  // Only the compatibility path uses replacement in the baseline.
  return { status: 200, record: version === 'v1' && !retainOmitted ? patch : { ...record, ...patch } };
}

export function orderAdapter(retainOmitted: boolean): OldTabAdapter {
  return Object.freeze({
    read,
    serialize(view, edit, clientVersion) {
      if (view === null || typeof view !== 'object' || Array.isArray(view)) throw new TypeError('Invalid Order view');
      return serialize(view, edit, clientVersion);
    },
    apply(input) {
      return apply(input, retainOmitted);
    },
  } satisfies OldTabAdapter);
}

export function saveOrderInstruction(previous: string, next: string): JsonObject {
  const record = { recipient: 'Ada', deliveryInstructions: previous };
  const request = serialize(read(record, 'v2'), [{ op: 'set', path: '/deliveryInstructions', value: next }], 'v2');
  const result = apply({ record, request, serverVersion: 'v2' }, false);
  if (result.status !== 200) throw new Error('Could not save the delivery instruction');
  return result.record;
}
