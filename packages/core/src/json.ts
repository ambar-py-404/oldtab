export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
export interface JsonObject {
  [key: string]: JsonValue;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function checkedString(value: string): string {
  if (!value.isWellFormed()) throw new TypeError('JSON contains an unpaired surrogate');
  return JSON.stringify(value);
}

function checkedNumber(value: number, safeIntegers: boolean): string {
  if (!Number.isFinite(value)) throw new TypeError('JSON numbers must be finite');
  if (safeIntegers && Number.isInteger(value) && !Number.isSafeInteger(value)) {
    throw new TypeError('JSON integer is outside the safe integer range');
  }
  return JSON.stringify(value);
}

function property(object: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) {
    throw new TypeError('JSON properties must be enumerable data properties');
  }
  return descriptor.value as unknown;
}

function encode(value: unknown, safeIntegers: boolean, ancestors: Set<object>): string {
  if (value === null || typeof value === 'boolean') return String(value);
  if (typeof value === 'string') return checkedString(value);
  if (typeof value === 'number') return checkedNumber(value, safeIntegers);
  if (typeof value !== 'object' || ancestors.has(value)) throw new TypeError('Expected an acyclic JSON value');

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== value.length + 1) {
        throw new TypeError('Expected a dense JSON array without extra properties');
      }
      const items = Array.from({ length: value.length }, (_, index) =>
        encode(property(value, String(index)), safeIntegers, ancestors));
      return '[' + items.join(',') + ']';
    }
    if (!isObject(value)) throw new TypeError('Expected a plain JSON object');
    const keys = Object.keys(value).sort();
    if (Reflect.ownKeys(value).length !== keys.length) throw new TypeError('Expected enumerable string keys');
    const fields = keys.map((key) => checkedString(key) + ':' + encode(property(value, key), safeIntegers, ancestors));
    return '{' + fields.join(',') + '}';
  } finally {
    ancestors.delete(value);
  }
}

/** RFC 8785 canonical text. Old Tab ingress additionally restricts integer values. */
export function canonicalize(value: unknown): string {
  return encode(value, false, new Set());
}

export function cloneJson(value: unknown): JsonValue {
  return JSON.parse(encode(value, true, new Set())) as JsonValue;
}

export function canonicalBytes(value: unknown): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(canonicalize(value));
}

export async function sha256(value: unknown): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', canonicalBytes(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Parse raw JSON before duplicate names or unsafe numbers can be discarded. */
export function parseJson(text: string): JsonValue {
  const tokenPattern = /[ \t\r\n]*(?:(?<token>[{}\[\]:,]|"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?))/y;
  let offset = 0;
  const next = (): string => {
    tokenPattern.lastIndex = offset;
    const match = tokenPattern.exec(text);
    offset = match ? tokenPattern.lastIndex : offset;
    return match?.groups?.token ?? '';
  };

  let token = next();
  const advance = (): string => {
    const current = token;
    token = next();
    return current;
  };
  const expect = (expected: string): void => {
    if (advance() !== expected) throw new SyntaxError('Expected ' + expected + ' in JSON');
  };
  const parse = (): JsonValue => {
    const current = advance();
    if (current === '{') {
      const entries = new Map<string, JsonValue>();
      if (token !== '}') {
        do {
          const name = advance();
          if (!name.startsWith('"')) throw new SyntaxError('Expected a JSON object name');
          const key = JSON.parse(name) as string;
          checkedString(key);
          if (entries.has(key)) throw new SyntaxError('Duplicate JSON object name: ' + key);
          expect(':');
          entries.set(key, parse());
          if (token !== ',') break;
          advance();
        } while (true);
      }
      expect('}');
      return Object.fromEntries(entries);
    }
    if (current === '[') {
      const items: JsonValue[] = [];
      if (token !== ']') {
        do {
          items.push(parse());
          if (token !== ',') break;
          advance();
        } while (true);
      }
      expect(']');
      return items;
    }
    if (!current || /^[}\]:,]/.test(current)) throw new SyntaxError('Expected a JSON value');
    const value = JSON.parse(current) as JsonValue;
    if (typeof value === 'number') checkedNumber(value, true);
    if (typeof value === 'string') checkedString(value);
    return value;
  };

  const value = parse();
  if (token || !/^[ \t\r\n]*$/.test(text.slice(offset))) throw new SyntaxError('Unexpected trailing JSON input');
  return value;
}
