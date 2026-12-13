import type { UpdatePolicy } from './policy.js';
import { naivePolicy, referencePolicy } from './policy.js';

const allowed = {
  '/missing': ['drop', 'retain'],
  '/objects': ['replace', 'mergeLeaves'],
  '/legacyDefaults': ['apply', 'skipImplicit'],
  '/explicitEmpty': ['ignore', 'write'],
} as const;

type PolicyPath = keyof typeof allowed;
type PolicyOperation = { op: 'replace'; path: PolicyPath; value: UpdatePolicy[keyof UpdatePolicy] };

export interface RepairProposal {
  schemaVersion: 'oldtab-repair/1';
  baselineSha256: string;
  ops: PolicyOperation[];
}

export const repairSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['schemaVersion', 'baselineSha256', 'ops'],
  properties: {
    schemaVersion: { type: 'string', enum: ['oldtab-repair/1'] },
    baselineSha256: { type: 'string', pattern: '^[0-9a-f]{64}$' },
    ops: {
      type: 'array', minItems: 1, maxItems: 4,
      items: {
        type: 'object', additionalProperties: false, required: ['op', 'path', 'value'],
        properties: {
          op: { type: 'string', enum: ['replace'] },
          path: { type: 'string', enum: Object.keys(allowed) },
          value: { type: 'string', enum: Object.values(allowed).flat() },
        },
      },
    },
  },
} as const;

function hasKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}

export function validateProposal(value: unknown, baselineSha256: string): RepairProposal {
  if (!hasKeys(value, ['schemaVersion', 'baselineSha256', 'ops']) || value.schemaVersion !== 'oldtab-repair/1') {
    throw new TypeError('Invalid repair JSON schema');
  }
  if (typeof value.baselineSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(value.baselineSha256)
      || value.baselineSha256 !== baselineSha256) throw new TypeError('Repair baseline digest does not match');
  if (!Array.isArray(value.ops) || value.ops.length < 1 || value.ops.length > 4) {
    throw new TypeError('A proposal requires one to four operations');
  }

  const seen = new Set<string>();
  for (const operation of value.ops as unknown[]) {
    if (!hasKeys(operation, ['op', 'path', 'value']) || operation.op !== 'replace'
        || typeof operation.path !== 'string' || !Object.hasOwn(allowed, operation.path)) {
      throw new TypeError('Invalid repair operation or path');
    }
    const options: readonly string[] = allowed[operation.path as PolicyPath];
    if (typeof operation.value !== 'string' || !options.includes(operation.value)) {
      throw new TypeError('Invalid value for policy path ' + operation.path);
    }
    if (seen.has(operation.path)) throw new TypeError('Duplicate policy path');
    seen.add(operation.path);
  }
  return value as unknown as RepairProposal;
}

export function applyProposal(baseline: UpdatePolicy, value: unknown, baselineSha256: string): UpdatePolicy {
  const { ops } = validateProposal(value, baselineSha256);
  const update = { ...baseline };
  for (const { path, value } of ops) Object.defineProperty(update, path.slice(1), { value, enumerable: true });
  return Object.freeze(update);
}

export function scriptedProposal(baselineSha256: string, policy: 'naive' | 'reference'): RepairProposal {
  const settings = policy === 'naive' ? naivePolicy : referencePolicy;
  const ops = (Object.keys(allowed) as PolicyPath[]).map((path) => ({
    op: 'replace' as const, path, value: settings[path.slice(1) as keyof UpdatePolicy],
  }));
  return { schemaVersion: 'oldtab-repair/1', baselineSha256, ops };
}
