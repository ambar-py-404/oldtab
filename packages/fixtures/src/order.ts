import type { JsonObject } from '@oldtab/core';
import baseline from './baseline.js';

export function saveOrderInstruction(previous: string | JsonObject, next: string): JsonObject {
  const record = typeof previous === 'string' ? { recipient: 'Ada', deliveryInstructions: previous } : previous;
  const request = baseline.serialize(baseline.read(record, 'v2'), [
    { op: 'set', path: '/deliveryInstructions', value: next },
  ], 'v2');
  const result = baseline.apply({ record, request, serverVersion: 'v2' });
  if (result.status !== 200) throw new Error('Could not save the delivery instruction');
  return result.record;
}
