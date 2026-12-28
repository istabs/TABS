// The folders the browser remembers, and a key for each that two folders of the same name do not share.
// @relation(STO-0003, scope=file)
// @relation(STO-0007, scope=file)
// @relation(STO-0033, scope=file)
// @relation(STO-0053, scope=file)
// @relation(STO-0054, scope=file)
// @relation(STO-0056, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../app/js/ui/folders.js');
const { fakeIndexedDB } = require('./fake-idb.js');

const h = (name, id) => ({ name, id });
const same = async (a, b) => a.id === b.id;
let n = 0;
const fresh = () => 'k' + (++n);

test('the first folder: remembered with a new key', async () => {
  for (const list of [[], null, undefined, 'junk', {}]) {
    const r = await F.remember(list, h('data', 1), same, () => 'new');
    assert.equal(r.key, 'new');
    assert.deepEqual(r.list.map((e) => [e.key, e.name]), [['new', 'data']]);
  }
});

test('the same folder again keeps its key and goes first; another of the same name gets its own', async () => {
  let r = await F.remember([], h('data', 1), same, fresh);
  const first = r.key;
  r = await F.remember(r.list, h('other', 2), same, fresh);
  r = await F.remember(r.list, h('data', 3), same, fresh);
  assert.notEqual(r.key, first, 'a second folder called "data"');
  r = await F.remember(r.list, h('data', 1), same, fresh);
  assert.equal(r.key, first);
  assert.deepEqual(r.list.map((e) => e.handle.id), [1, 3, 2]);
});

test('at most MAX folders; entries that are not ours are dropped; a handle that fails to compare is not the folder', async () => {
  let list = [];
  for (let i = 0; i < F.MAX + 5; i++) list = (await F.remember(list, h('f' + i, i), same, fresh)).list;
  assert.equal(list.length, F.MAX);
  assert.equal(list[0].name, 'f' + (F.MAX + 4));
  const r = await F.remember([null, { key: 1 }, { handle: h('x', 9) }, { key: 'ok', handle: h('y', 8) }], h('z', 7), async () => { throw new Error('gone'); }, () => 'z');
  assert.deepEqual(r.list.map((e) => e.key), ['z', 'ok']);
});

test('new keys are different and made of letters and digits', () => {
  global.crypto = global.crypto || require('node:crypto').webcrypto;
  const keys = new Set(Array.from({ length: 200 }, () => F.newKey()));
  assert.equal(keys.size, 200);
  for (const k of keys) assert.match(k, /^[a-z0-9]{9}$/);
});

test('outside a browser nothing is remembered and nothing fails', async () => {
  assert.deepEqual(await F.load(), []);
  await F.save([{ key: 'a' }]);
});

// ---- the restricted folders of an entry (M9)

test('restricted folders: those of ours, once each; an entry of before has none', () => {
  const r = (key) => ({ key, name: key, handle: h(key, key) });
  assert.deepEqual(F.restrictedOf({ restricted: [r('a'), null, 'x', { key: 'n' }, { handle: h('q', 1) }, { key: '', handle: h('q', 1) }, r('b'), r('a'), r('constructor')] }).map((x) => x.key), ['a', 'b', 'constructor']);
  for (const e of [null, undefined, {}, { restricted: 'a' }, { restricted: {} }]) assert.deepEqual(F.restrictedOf(e), []);
});

test('the base chosen again keeps its restricted folders; another folder does not get them', async () => {
  const kept = [{ key: 'r', name: 'HR', handle: h('HR', 5) }];
  let r = await F.remember([{ key: 'k', name: 'data', handle: h('data', 1), restricted: kept }], h('data', 1), same, fresh);
  assert.deepEqual(r.list[0].restricted, kept);
  r = await F.remember(r.list, h('data', 2), same, fresh);
  assert.deepEqual([r.list[0].restricted, r.list[1].restricted], [[], kept]);
});

test('what a folder chosen is: the base, attached, inside the base, another; a handle of a folder gone is not it', async () => {
  const f = (id, inside) => ({ name: id, id, isSameEntry: async (o) => o.id === id, resolve: async (o) => (inside === o.id ? [o.id] : null) });
  const gone = { isSameEntry: async () => { throw new Error('gone'); }, resolve: async () => { throw new Error('gone'); } };
  const list = [{ name: 'Gone', handle: gone }, { name: 'HR', handle: f('hr') }];
  assert.deepEqual(await F.place(f('b'), list, f('b')), { what: 'base' });
  assert.deepEqual(await F.place(f('b'), list, f('hr')), { what: 'attached', name: 'HR' });
  assert.deepEqual(await F.place(f('b', 'in'), list, f('in')), { what: 'inside' });
  assert.deepEqual(await F.place(f('b'), [], f('x')), { what: 'other' });
  assert.deepEqual(await F.place(gone, list, f('x')), { what: 'other' });
});

test('asking again: only for what would be asked, each in turn, and a refusal stops nothing', async () => {
  const asked = [], e = (name, perm, fail) => ({ name, handle: { queryPermission: async () => { if (perm === 'throws') throw new Error('gone'); return perm; }, requestPermission: async (o) => { asked.push([name, o.mode]); if (fail) throw new Error('no click'); } } });
  await F.allow([]);
  await F.allow([e('a', 'granted'), e('b', 'prompt', true), e('c', 'denied'), e('d', 'throws'), e('e', 'prompt')]);
  assert.deepEqual(asked, [['b', 'readwrite'], ['e', 'readwrite']]);
});

test('kept with the base in one step, for that base only; reopening keeps what another tab attached', async () => {
  const db = fakeIndexedDB(), add = (x) => (l) => l.concat({ key: x, name: x, handle: { x } });
  globalThis.indexedDB = db.indexedDB;
  try {
    assert.equal(await F.change('k', add('a')), false, 'nothing remembered');
    await F.save([{ key: 'k', name: 'data', handle: {} }, { key: 'z', name: 'other', handle: {} }]);
    assert.deepEqual(await Promise.all([F.change('k', add('a')), F.change('k', add('b'))]), [true, true]);
    assert.equal(await F.change('none', add('c')), false);
    const of = async (key) => F.restrictedOf((await F.load()).find((e) => e.key === key)).map((r) => r.key);
    assert.deepEqual([await of('k'), await of('z')], [['a', 'b'], []]);
    const back = await F.reopen({ key: 'k', name: 'data', handle: Object.assign(Object.create({ requestPermission: async () => 'granted' }), {}) });
    assert.deepEqual([F.restrictedOf(back).map((r) => r.key), await of('k')], [['a', 'b'], ['a', 'b']], 'the page knew of none');
    db.fail = 'write';
    assert.equal(await F.change('k', add('c')), false, 'the browser refused');
  } finally { delete globalThis.indexedDB; }
});

// ---- the M9 audit: findings 2 and 21

test('audit 21: a list of folders that can\'t be read is not written over', async () => {
  const db = fakeIndexedDB(); globalThis.indexedDB = db.indexedDB;
  const I = require('../app/js/idb.js'), get = I.get;
  const handle = (name) => ({ name, isSameEntry: async (o) => o.name === name, requestPermission: async () => 'granted' });
  // what the stand-in keeps is a copy, without functions: the list is put in as it is read
  const list = () => [{ key: 'k', name: 'data', handle: handle('data'), restricted: [{ key: 'r', name: 'Board', handle: handle('Board') }] }, { key: 'other', name: 'other', handle: handle('other') }];
  let fails = 0, written = [];
  const put = I.put;
  I.get = async () => { if (fails-- > 0) throw new Error('no answer'); return list(); };
  I.put = async (k, v) => { written.push(v.map((e) => [e.key, (e.restricted || []).length])); };
  globalThis.showDirectoryPicker = async () => handle('data');
  try {
    assert.equal((await F.pick()).key, 'k'); assert.deepEqual(written.pop(), [['k', 1], ['other', 0]]);
    fails = 1; assert.equal((await F.pick()).key, 'k', 'asked once more'); assert.deepEqual(written.pop(), [['k', 1], ['other', 0]]);
    fails = 9; assert.ok((await F.pick()).key); assert.deepEqual(written, []);
    fails = 9; assert.equal((await F.reopen(list()[0])).restricted.length, 1); assert.deepEqual(written, []);
    fails = 0; await F.reopen(list()[1]); assert.deepEqual(written.pop(), [['other', 0], ['k', 1]]);
    // attached(): what is remembered now; null when it is not known
    assert.deepEqual((await F.attached('k')).map((r) => r.key), ['r']); assert.deepEqual(await F.attached('other'), []);
    assert.equal(await F.attached('nobody'), null);
    fails = 9; await assert.rejects(F.attached('k'));
  } finally { I.get = get; I.put = put; delete globalThis.showDirectoryPicker; }
});
