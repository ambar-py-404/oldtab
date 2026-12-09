export interface UpdatePolicy {
  readonly missing: 'drop' | 'retain';
  readonly objects: 'replace' | 'mergeLeaves';
  readonly legacyDefaults: 'apply' | 'skipImplicit';
  readonly explicitEmpty: 'write' | 'ignore';
}

export const baselinePolicy = Object.freeze({
  missing: 'drop', objects: 'replace', legacyDefaults: 'apply', explicitEmpty: 'write',
} as const satisfies UpdatePolicy);

export const naivePolicy = Object.freeze({
  missing: 'retain', objects: 'mergeLeaves', legacyDefaults: 'skipImplicit', explicitEmpty: 'ignore',
} as const satisfies UpdatePolicy);

export const referencePolicy = Object.freeze({
  ...naivePolicy, explicitEmpty: 'write',
} as const satisfies UpdatePolicy);
