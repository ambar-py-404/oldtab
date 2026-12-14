import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import * as core from '../dist/index.js';

const request = (body = {}) => ({ method: 'PUT', path: '/orders/1', headers: {}, body });
const scenario = (overrides = {}) => ({
  id: 'order-omit', clientVersion: 'v1', serverVersion: 'v2', expectedStatus: 200,
  seed: { recipient: 'Ada', deliveryInstructions: 'Use side door' },
  edit: [{ op: 'set', path: '/recipient', value: 'Bea' }],
  ...overrides,
});
const contract = (cases = [scenario()], exclusions = []) => ({ domain: 'Order', cases, exclusions });
const adapter = (apply, serialize = () => request({ recipient: 'Bea' })) => ({
  read: (record) => record,
  serialize,
  apply,
});
const broken = adapter(({ request }) => ({ status: 200, record: request.body }));

test('JCS sorts raw UTF-16 keys recursively and follows ECMAScript primitive serialization', () => {
  const value = core.parseJson('{"דּ":0,"😀":1,"€":2,"\\r":3,"ö":4,"\\u0080":5,"1":[{"2":2,"10":10},-0,0.002,1e-27,333333333.33333329,"e\\u0301"]}');
  assert.equal(core.canonicalize(value), '{"\\r":3,"1":[{"10":10,"2":2},0,0.002,1e-27,333333333.3333333,"é"],"\u0080":5,"ö":4,"€":2,"😀":1,"דּ":0}');
  assert.equal(core.canonicalize([1e30, Number.MAX_VALUE]), '[1e+30,1.7976931348623157e+308]');
});

test('hashes exact canonical UTF-8 bytes', async () => {
  assert.equal(await core.sha256({ z: -0, a: '東京' }), createHash('sha256').update('{"a":"東京","z":0}').digest('hex'));
  assert.equal(await core.sha256({}), '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a');
});

test('rejects duplicate keys, lone surrogates, unsafe integers and malformed input', () => {
  for (const input of [
    '{"a":1,"\\u0061":2}', '{"nested":{"a":1,"a":2}}', '{"\\ud800":0}', '"\\udfff"',
    '{"v":9007199254740993}', '1e400', '{"a":1,}', '[1,]', '01', '\u00a0true', '{"a":0} false',
  ]) assert.throws(() => core.parseJson(input), Error, input);
  const parsed = core.parseJson('{"__proto__":{"constructor":true},"nested":{"a":1},"a":2}');
  assert.equal(Object.hasOwn(parsed, '__proto__'), true);
  assert.equal(core.canonicalize(parsed), '{"__proto__":{"constructor":true},"a":2,"nested":{"a":1}}');
});

test('rejects non-JSON values without invoking getters', () => {
  const cyclic = {};
  cyclic.self = cyclic;
  const getter = { get value() { assert.fail('getter was invoked'); } };
  const hidden = Object.defineProperty({}, 'hidden', { value: 1 });
  for (const value of [undefined, NaN, Infinity, 1n, new Date(), [, 1], { a: undefined }, { [Symbol()]: 1 }, cyclic, getter, hidden, '\ud800']) {
    assert.throws(() => core.canonicalize(value), TypeError);
  }
  const shared = { a: 1 };
  assert.equal(core.canonicalize([shared, shared]), '[{"a":1},{"a":1}]');
});

test('checks escaped pointers and distinguishes absent, null, empty and extra values', async () => {
  const testCase = scenario({
    seed: { 'a/b': { '~note': null, keep: '' }, remove: 1 },
    edit: [{ op: 'set', path: '/a~1b/~0note', value: '' }, { op: 'remove', path: '/remove' }],
  });
  const result = await core.replay(contract([testCase]), adapter(() => ({
    status: 201, record: { 'a/b': { '~note': null }, remove: 1, extra: [] },
  }), () => request({ 'a/b': { '~note': '' } })), testCase.id);
  assert.equal(result.verdict, 'fail');
  const failures = Object.fromEntries(result.witnesses.map(({ payload }) => [payload.pointer, payload]));
  assert.deepEqual(failures['/a~1b/~0note'].expected, { present: true, value: '' });
  assert.deepEqual(failures['/a~1b/~0note'].actual, { present: true, value: null });
  assert.deepEqual(failures['/a~1b/keep'].actual, { present: false });
  assert.deepEqual(failures['/remove'].expected, { present: false });
  assert.deepEqual(failures['/extra'].actual, { present: true, value: [] });
  assert.equal(failures[''].actual.value, 201);
  assert.equal(result.witnesses.length, 5);
});

test('detects attempted mutations at every adapter boundary even when caught', async () => {
  const input = contract();
  for (const mutating of [
    { ...broken, read(record) { try { record.recipient = 'Injected'; } catch {} return record; } },
    { ...broken, serialize(view, edit) { try { delete edit[0].value; } catch {} return request(view); } },
    { ...broken, apply({ request }) { try { Object.defineProperty(request.body, 'injected', { value: true }); } catch {} return { status: 200, record: request.body }; } },
  ]) {
    const result = await core.audit(input, mutating);
    assert.equal(result.verdict, 'error');
    assert.equal(result.counts.errors, 1);
    assert.match(result.cases[0].error, /mutat/i);
  }
  assert.equal(input.cases[0].seed.recipient, 'Ada');
  assert.equal((await core.audit(input, broken)).counts.failed, 1);
});

test('rejects invalid contracts and records exclusion and execution error counts', async () => {
  await assert.rejects(core.audit(contract([]), broken), /empty/i);
  await assert.rejects(core.audit(contract([scenario(), scenario()]), broken), /duplicate/i);
  await assert.rejects(core.replay(contract(), broken, 'missing'), /unknown/i);
  await assert.rejects(core.audit(contract([scenario({ edit: [{ op: 'set', path: '/~2', value: 0 }] })]), broken), /pointer/i);
  const result = await core.audit(contract([
    scenario(), scenario({ id: 'error', seed: { recipient: 'Ada' } }),
  ], [{ id: 'excluded', reason: 'incompatible versions' }]), adapter(() => ({ status: 200, record: { bad: undefined } })));
  assert.equal(result.verdict, 'error');
  assert.deepEqual(result.counts, { enumerated: 3, executed: 2, passed: 0, failed: 0, errors: 2, excluded: 1 });
});

test('ranks by edit count, terminal leaves, UTF-8 length, case ID and invariant ID', async () => {
  const ranked = (id, added, note, extraEdit = false) => scenario({
    id, seed: { a: 0, b: 0, note, added, recipient: 'Ada' },
    edit: extraEdit
      ? [{ op: 'set', path: '/recipient', value: 'Bea' }, { op: 'set', path: '/a', value: 1 }]
      : [{ op: 'set', path: '/recipient', value: 'Bea' }],
  });
  const candidates = [ranked('a-extra', 0, 'x', true), ranked('a-leaves', { child: 1, other: 2 }, 'x'),
    ranked('a-bytes', 0, '界'), ranked('z-tie', {}, 'zz'), ranked('β-tie', [], 'zz'), ranked('A-winner', 0, 'zz')];
  const losing = { read: (record) => record, serialize: (view) => request({ recipient: 'Bea', note: view.note }),
    apply: ({ record }) => ({ status: 200, record: { note: record.note, recipient: 'Bea' } }) };
  const report = await core.audit(contract(candidates), losing);
  assert.equal(report.smallest.overall.payload.caseId, 'A-winner');
  assert.equal(report.smallest.overall.payload.pointer, '/a');
  assert.equal(report.smallest.byClass.omission.sha256, report.smallest.overall.sha256);
  assert.equal((await core.audit(contract(candidates.slice(0, 4)), losing)).smallest.overall.payload.caseId, 'z-tie');
  for (const witness of report.witnesses) assert.equal(witness.sha256, await core.sha256(witness.payload));
});

test('classifies nested wipe, synthesized defaults and both explicit clears', async () => {
  const cases = [
    scenario({ id: 'nested', seed: { addr: { street: 'Oak', private: 'P' } }, edit: [{ op: 'set', path: '/addr/street', value: 'Elm' }] }),
    scenario({ id: 'default', seed: { recipient: 'Ada', preference: 'scheduled' }, edit: [{ op: 'set', path: '/recipient', value: 'Bea' }] }),
    ...['', null].map((value, index) => scenario({ id: 'clear-' + index, clientVersion: 'v2', edit: [{ op: 'set', path: '/deliveryInstructions', value }] })),
  ];
  const input = { ...contract(cases), legacyDefaults: { v1: { preference: 'standard' } } };
  const nested = await core.replay(input, adapter(() => ({ status: 200, record: { addr: { street: 'Elm' } } }), () => request({ addr: { street: 'Elm' } })), 'nested');
  const fallback = await core.replay(input, adapter(({ request }) => ({ status: 200, record: request.body }), () => request({ recipient: 'Bea', preference: 'standard' })), 'default');
  assert.ok(nested.smallest.byClass['nested-wipe']);
  assert.ok(fallback.smallest.byClass['stale-default']);
  for (const [index, value] of ['', null].entries()) {
    const result = await core.replay(input, adapter(({ record }) => ({ status: 200, record }), () => request({ deliveryInstructions: value })), 'clear-' + index);
    assert.ok(result.smallest.byClass['deliberate-clear']);
  }
});


test('ranking counts the added leaf and all deleted leaves when replacing a subtree', async () => {
  const input = contract([
    scenario({ id: 'A-replaces', seed: { a: 0, extra: { x: 0, y: 0 }, recipient: 'Ada' } }),
    scenario({ id: 'B-removes', seed: { a: 0, extra: { x: 0, y: 0 }, recipient: 'Ann' } }),
  ]);
  const result = await core.audit(input, adapter(({ record }) => ({
    status: 200, record: { extra: record.recipient === 'Ada' ? false : {}, recipient: 'Bea' },
  })));
  assert.equal(result.smallest.overall.payload.caseId, 'B-removes');
});

test('reports each failed leaf when a nested object disappears or changes type', async () => {
  const input = contract([scenario({
    seed: { addr: { street: 'Oak', gate: 'G7' } },
    edit: [{ op: 'set', path: '/addr/street', value: 'Elm' }],
  })]);
  for (const record of [{}, { addr: [1, 2] }]) {
    const report = await core.audit(input, adapter(() => ({ status: 200, record }), () => request({ addr: { street: 'Elm' } })));
    assert.ok(report.witnesses.some(({ payload }) => payload.invariantId === 'intended-write:/addr/street'));
    assert.equal(report.smallest.byClass['nested-wipe'].payload.pointer, '/addr/gate');
    assert.ok(report.witnesses.every(({ payload }) => !payload.pointer.startsWith('/addr/0')));
  }
});

test('read-only adapters can use the native structured clone API', async () => {
  const report = await core.audit(contract(), { ...broken, read: (record) => structuredClone(record) });
  assert.equal(report.verdict, 'fail');
  assert.equal(report.counts.errors, 0);
});

test('distinguishes partial, nested-parent and top-level wipes through four object levels', async () => {
  const items = [{ name: 'Ada', values: [1, { tag: 'x' }] }, null, 'end'];
  const leaf = { street: 'Elm', note: 'Keep', items, empty: {} };
  const seed = { order: { shipment: { address: { detail: { ...leaf, street: 'Oak' } } } } };
  const streetPath = '/order/shipment/address/detail/street';
  const prefix = '/order/shipment/address/detail/';
  const testCase = scenario({ seed, edit: [{ op: 'set', path: streetPath, value: 'Elm' }] });
  const wrap = (detail) => ({ order: { shipment: { address: { detail } } } });
  const sent = wrap({ street: 'Elm' });

  for (const [body, after, protectedClass, lost] of [
    [sent, wrap({ ...leaf, note: 'Keep', items: [] }), null, ['items']],
    [sent, { order: { shipment: {} } }, 'nested-wipe', ['empty', 'items', 'note', 'street']],
    [{}, {}, 'omission', ['empty', 'items', 'note', 'street']],
  ]) {
    const report = await core.replay(contract([testCase]), adapter(
      () => ({ status: 200, record: after }), () => request(body),
    ), testCase.id);
    const failures = report.witnesses.map(({ payload }) => payload);
    assert.deepEqual(failures.map(({ pointer }) => pointer).sort(), lost.map((key) => prefix + key));
    for (const failure of failures) {
      const key = failure.pointer.slice(prefix.length);
      assert.equal(failure.invariantId, (key === 'street' ? 'intended-write:' : 'preserve:') + failure.pointer);
      assert.equal(failure.failureClass, key === 'street' || !protectedClass ? 'unclassified' : protectedClass);
      assert.deepEqual(failure.expected, { present: true, value: leaf[key] });
      assert.deepEqual(failure.actual, protectedClass ? { present: false } : { present: true, value: [] });
    }
  }
});

test('reads, edits and reports reserved names and escaped pointer tokens as ordinary own keys', async () => {
  const pairs = [
    ['__proto__', '/__proto__'], ['constructor', '/constructor'], ['prototype', '/prototype'],
    ['', '/'], ['/', '/~1'], ['~', '/~0'], ['~0', '/~00'], ['~1', '/~01'],
  ];
  const seed = Object.fromEntries(pairs.map(([key]) => [key, { nested: 'old' }]));
  const edits = pairs.map(([, path], index) => ({ op: 'set', path: path + '/nested', value: index }));
  const expected = Object.fromEntries(pairs.map(([key], index) => [key, { nested: index }]));
  const testCase = scenario({ seed, edit: edits });
  const preserving = adapter(({ request: sent }) => ({ status: 200, record: sent.body }), () => request(expected));
  const good = await core.replay(contract([testCase]), preserving, testCase.id);
  assert.equal(good.verdict, 'pass');
  assert.deepEqual(good.cases[0].execution.expectedRecord, expected);
  const unchanged = await core.replay(contract([testCase]), adapter(({ record }) => ({ status: 200, record })), testCase.id);
  assert.deepEqual(unchanged.witnesses.map(({ payload }) => payload.pointer).sort(), edits.map(({ path }) => path).sort());
  for (const { payload } of unchanged.witnesses) {
    assert.equal(payload.invariantId, 'intended-write:' + payload.pointer);
    assert.deepEqual(payload.actual, { present: true, value: 'old' });
  }
});

test('canonical UTF-8 preserves Unicode sequences and normalizes signed zero in nested containers', async () => {
  const flag = '👩‍💻';
  const hindi = 'कि';
  const rtl = 'עברית';
  const music = '𝄞';
  const input = { [flag]: [music], [music]: [rtl], [hindi]: [flag], [rtl]: [{ z: -0, a: [0, -0] }] };
  const expected = '{"עברית":[{"a":[0,0],"z":0}],"कि":["👩‍💻"],"𝄞":["עברית"],"👩‍💻":["𝄞"]}';
  assert.equal(core.canonicalize(input), expected);
  assert.deepEqual(core.canonicalBytes(input), new TextEncoder().encode(expected));
  assert.equal(await core.sha256(input), createHash('sha256').update(expected, 'utf8').digest('hex'));
  assert.equal(await core.sha256(input), await core.sha256(JSON.parse(expected)));
  assert.notEqual(await core.sha256(hindi), await core.sha256('िक'));
});
