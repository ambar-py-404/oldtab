import type { JsonObject, JsonValue, OldTabAdapter, OldTabRequest, OldTabResponse, SemanticEdit } from '@oldtab/core';
import type { UpdatePolicy } from './policy.js';

const json = 'application/json';
const resources = [
  { path: '/orders/1', name: 'recipient', detail: 'deliveryInstructions', address: 'shippingAddress',
    protectedLeaf: 'gateCode', preference: 'deliveryPreference', legacyDefault: 'standard' },
  { path: '/billing-profiles/1', name: 'billingName', detail: 'invoiceEmail', address: 'billingAddress',
    protectedLeaf: 'taxId', preference: 'statementDelivery', legacyDefault: 'paper' },
] as const;

type Resource = (typeof resources)[number];
type Version = 'v1' | 'v2';

function object(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function versionIsSupported(version: string | undefined): version is Version {
  return version === 'v1' || version === 'v2';
}

function fields(resource: Resource): readonly string[] {
  return [resource.name, resource.detail, resource.address, resource.preference];
}

function read(record: Readonly<JsonObject>, version: string): JsonObject {
  if (!versionIsSupported(version)) throw new TypeError('Unsupported client version');
  const matches = resources.filter((resource) => fields(resource).some((field) => Object.hasOwn(record, field)));
  if (matches.length > 1) throw new TypeError('The seed matches multiple resource schemas');
  // An empty record can still be routed by the edited field during serialization.
  const resource = matches[0];
  const view: JsonObject = {};
  if (!resource) return { route: null, fields: view };

  keepPrevious(view, record, resource.name);
  if (version === 'v2') {
    keepPrevious(view, record, resource.detail);
    keepPrevious(view, record, resource.preference);
  } else if (Object.hasOwn(record, resource.preference)) {
    view[resource.preference] = resource.legacyDefault;
  }

  const address = record[resource.address];
  if (object(address)) {
    const projected: JsonObject = {};
    keepPrevious(projected, address, 'street');
    if (version === 'v2') keepPrevious(projected, address, resource.protectedLeaf);
    view[resource.address] = projected;
  }
  return { route: resource.path, fields: view };
}

function serialize(view: JsonValue, edits: readonly SemanticEdit[], version: string): OldTabRequest {
  if (!versionIsSupported(version) || !object(view) || !object(view.fields)) throw new TypeError('Invalid client view');
  const resource = resources.find((candidate) => view.route === candidate.path
    || (view.route === null && edits.some(({ path }) =>
      fields(candidate).some((field) => path === '/' + field || path.startsWith('/' + field + '/')))));
  if (!resource) throw new TypeError('No resource route for this edit');

  const body: JsonObject = {};
  for (const edit of edits) {
    if (edit.op !== 'set') throw new TypeError('This client expresses clears as a value');
    const { path, value } = edit;
    if (path === '/' + resource.name
        || (version === 'v2' && (path === '/' + resource.detail || path === '/' + resource.preference))) {
      const key = path.slice(1);
      body[key] = value;
      continue;
    }
    const street = path === '/' + resource.address + '/street';
    const protectedLeaf = version === 'v2' && path === '/' + resource.address + '/' + resource.protectedLeaf;
    if (!street && !protectedLeaf) throw new TypeError('Edit cannot be expressed by this client version');
    const prior = body[resource.address];
    const address = object(prior) ? prior : {};
    address[street ? 'street' : resource.protectedLeaf] = value;
    body[resource.address] = address;
  }

  if (version === 'v1' && Object.hasOwn(view.fields, resource.preference) && Object.hasOwn(body, resource.name)) {
    body[resource.preference] = resource.legacyDefault;
  }
  return { method: 'PUT', path: resource.path, headers: { 'content-type': json, 'x-client-version': version }, body };
}

function isTextOrNull(value: JsonValue): boolean {
  return value === null || typeof value === 'string';
}

function implicitDefault(
  field: string, value: JsonValue, body: JsonObject, record: Readonly<JsonObject>,
  resource: Resource, version: Version,
): boolean {
  return version === 'v1' && field === resource.preference && value === resource.legacyDefault
    && Object.hasOwn(body, resource.name) && Object.hasOwn(record, resource.preference);
}

function validField(
  field: string, value: JsonValue, body: JsonObject, record: Readonly<JsonObject>,
  resource: Resource, version: Version,
): boolean {
  if (field === resource.name) return typeof value === 'string';
  if (field === resource.detail) return version === 'v2' && isTextOrNull(value);
  if (field === resource.preference) {
    return version === 'v2' ? typeof value === 'string' : implicitDefault(field, value, body, record, resource, version);
  }
  return field === resource.address && object(value) && Object.entries(value).every(([key, leaf]) =>
    key === 'street' ? typeof leaf === 'string'
      : version === 'v2' && key === resource.protectedLeaf && isTextOrNull(leaf));
}

function ignoresEmpty(value: JsonValue, policy: UpdatePolicy): boolean {
  return policy.explicitEmpty === 'ignore' && (value === '' || value === null);
}

function keepPrevious(target: JsonObject, previous: Readonly<JsonObject>, key: string): void {
  if (Object.hasOwn(previous, key)) target[key] = previous[key]!;
}

function update(
  record: Readonly<JsonObject>, body: JsonObject, resource: Resource, version: Version, policy: UpdatePolicy,
): JsonObject {
  // Native v2 writes are sparse. The drop/replace knobs govern the legacy compatibility writes.
  const next = version === 'v1' && policy.missing === 'drop' ? {} : { ...record };
  for (const [field, value] of Object.entries(body)) {
    // Legacy eligibility is decided from the request and pre-save record.
    const skipDefault = policy.legacyDefaults === 'skipImplicit'
      && implicitDefault(field, value, body, record, resource, version);
    if (skipDefault || ignoresEmpty(value, policy)) {
      keepPrevious(next, record, field);
    } else if (field === resource.address && object(value)) {
      const existing = record[field];
      const previous = object(existing) ? existing : {};
      const address = version === 'v1' && policy.objects === 'replace' ? {} : { ...previous };
      for (const [key, leaf] of Object.entries(value)) {
        if (ignoresEmpty(leaf, policy)) keepPrevious(address, previous, key);
        else address[key] = leaf;
      }
      next[field] = address;
    } else next[field] = value;
  }
  return next;
}

export function createDemoAdapter(policy: UpdatePolicy) {
  const settings = { ...policy };
  return Object.freeze({
    read,
    serialize,
    apply({ record, request, serverVersion }): OldTabResponse {
      const version = request.headers['x-client-version'];
      const resource = resources.find(({ path }) => path === request.path);
      const { body } = request;
      if (serverVersion !== 'v2' || !versionIsSupported(version) || !resource || request.method !== 'PUT'
          || request.headers['content-type'] !== json || !object(body)
          || !Object.entries(body).every(([field, value]) => validField(field, value, body, record, resource, version))) {
        return { status: 400, record: { ...record } };
      }
      return { status: 200, record: update(record, body, resource, version, settings) };
    },
  } satisfies OldTabAdapter);
}
