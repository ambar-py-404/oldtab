import type { JsonObject, JsonValue } from './json.js';

export type SemanticEdit =
  | { readonly op: 'set'; readonly path: string; readonly value: JsonValue }
  | { readonly op: 'remove'; readonly path: string };

export interface AuditCase {
  readonly id: string;
  readonly domain?: string;
  readonly clientVersion: string;
  readonly serverVersion: string;
  readonly expectedStatus: number;
  readonly seed: JsonObject;
  readonly edit: readonly SemanticEdit[];
}

export interface AuditContract {
  readonly domain: string;
  readonly cases: readonly AuditCase[];
  readonly exclusions: readonly { readonly id: string; readonly reason: string }[];
  readonly legacyDefaults?: Readonly<Record<string, JsonObject>>;
}

export interface OldTabRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: JsonValue;
}

export interface OldTabResponse {
  readonly status: number;
  readonly record: JsonObject;
}

type Awaitable<T> = T | Promise<T>;

export interface OldTabAdapter {
  read(record: Readonly<JsonObject>, clientVersion: string): Awaitable<JsonValue>;
  serialize(view: JsonValue, edit: readonly SemanticEdit[], clientVersion: string): Awaitable<OldTabRequest>;
  apply(input: {
    readonly record: Readonly<JsonObject>;
    readonly request: OldTabRequest;
    readonly serverVersion: string;
  }): Awaitable<OldTabResponse>;
}

export type FailureClass = 'omission' | 'nested-wipe' | 'stale-default' | 'deliberate-clear' | 'unclassified';
export type Observation = { present: false } | { present: true; value: JsonValue };

export interface CaseExecution {
  request: OldTabRequest;
  status: number;
  before: JsonObject;
  after: JsonObject;
  expectedRecord: JsonObject;
}

export interface WitnessPayload {
  formatVersion: 'oldtab-witness/1';
  domain: string;
  caseId: string;
  contractSha256: string;
  clientVersion: string;
  serverVersion: string;
  edit: readonly SemanticEdit[];
  request: OldTabRequest;
  status: number;
  before: JsonObject;
  after: JsonObject;
  failureClass: FailureClass;
  invariantId: string;
  pointer: string;
  expected: Observation;
  actual: Observation;
}

export interface Witness {
  payload: WitnessPayload;
  sha256: string;
}

export type CaseResult =
  | { caseId: string; verdict: 'pass' | 'fail'; execution: CaseExecution }
  | { caseId: string; verdict: 'error'; error: string };

export interface AuditReport {
  formatVersion: 'oldtab-report/1';
  domain: string;
  contractSha256: string;
  verdict: 'pass' | 'fail' | 'error';
  counts: { enumerated: number; executed: number; passed: number; failed: number; errors: number; excluded: number };
  exclusions: AuditContract['exclusions'];
  cases: CaseResult[];
  witnesses: Witness[];
  smallest: { overall: Witness | null; byClass: Partial<Record<FailureClass, Witness>> };
}
