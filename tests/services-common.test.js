// What the services share (services/common.js): roles, typed values, and files known only in part.
// @relation(TSK-0010, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../app/js/services/common.js');
const { world, refused, NOBODY } = require('./services.js');

// what a check returns, and its first error
const tried = (f, ...args) => { let e = null; const v = f((k, list) => { if (list) e = list[0]; }, 'x', ...args); return [v, e]; };

// @relation(STO-0007, scope=function)
test('need: each role does what the ones below it do', () => {
  const ok = { viewer: ['viewer', 'editor', 'admin'], editor: ['editor', 'admin'], admin: ['admin'] };
  for (const role of ['editor', 'admin']) for (const has of ['viewer', 'editor', 'admin']) {
    if (ok[role].includes(has)) C.need({ role: has }, role); else assert.throws(() => C.need({ role: has }, role), refused('Forbidden', /^Only an /));
  }
  for (const actor of NOBODY.slice(1)) assert.throws(() => C.need(actor, 'viewer'), refused('Forbidden'));
});

test('a day, a time, a whole number', () => {
  for (const [raw, v] of [['2028-02-29', '2028-02-29'], [' 2027-01-05 ', '2027-01-05'], ['', null], [' ', null], [null, null], [undefined, null]]) assert.deepEqual(tried(C.date, raw), [v, null]);
  for (const raw of ['2027-02-29', '2027-1-5', '05/01/2027', '0000-01-01', 5, {}]) assert.deepEqual(tried(C.date, raw), [null, C.MESSAGES.date], String(raw));
  for (const [raw, v] of [['00:00', '00:00'], ['23:59', '23:59'], ['14:00:59', '14:00'], ['14:00:00.000', '14:00'], ['', null]]) assert.deepEqual(tried(C.time, raw), [v, null]);
  for (const raw of ['24:00', '9:00', '14', '14:60', '14:00:60', 1400]) assert.deepEqual(tried(C.time, raw), [null, C.MESSAGES.time], String(raw));
  for (const [raw, v] of [['1', 1], [' 09 ', 9], ['+9', 9], [1, 1], [9, 9], ['', null], [null, null]]) assert.deepEqual(tried(C.int, raw, 1, 9), [v, null]);
  for (const raw of ['1.5', 1.5, '1e3', '0x1', 'x', NaN, Infinity, '9'.repeat(16), true, {}]) assert.deepEqual(tried(C.int, raw, 1, 9), [null, C.MESSAGES.integer], String(raw));
  for (const raw of ['0', 10, '-1']) assert.deepEqual(tried(C.int, raw, 1, 9), [null, C.MESSAGES.range(1, 9)], String(raw));
  assert.ok(Object.is(tried(C.int, '-0', 0, 1)[0], 0));
});

test('a checkbox, a choice, a text and a name', () => {
  for (const raw of [undefined, null, '', 'false', 'FALSE', '0', false, 0]) assert.equal(C.bool(raw), false, String(raw));
  for (const raw of ['on', 'true', '1', true]) assert.equal(C.bool(raw), true, String(raw));
  assert.deepEqual(tried(C.oneOf, '', ['a'], 'z'), ['z', null]);
  assert.deepEqual(tried(C.oneOf, 'a', ['a'], 'z'), ['a', null]);
  for (const raw of ['b', 'A', 'constructor', ['a']]) assert.equal(tried(C.oneOf, raw, ['a'], 'z')[1], C.MESSAGES.choice);
  assert.deepEqual(tried(C.text, ' a ', { max: 1 }), ['a', null]);
  assert.deepEqual(tried(C.text, '\u{1F600}'.repeat(3), { max: 3 }), ['\u{1F600}'.repeat(3), null], 'characters, not UTF-16 units');
  assert.equal(tried(C.text, 'ab', { max: 1 })[1], 'At most 1 characters (this has 2).');
  assert.equal(tried(C.text, 'a\0', {})[1], C.MESSAGES.nullChar);
  assert.equal(tried(C.text, ' \u3000', { required: true })[1], C.MESSAGES.required);
  assert.equal(C.cleanName('  Ac\u0327a\u0303o  1 '), 'A\u00e7\u00e3o 1');
});

// @relation(STO-0040, scope=function)
test('a text sent back as the page showed it, or as it is stored, stays as it is stored', () => {
  const stored = 'a\0b\r\nc';
  for (const raw of [stored, 'a\uFFFDb\nc', 'a\uFFFDbc']) assert.deepEqual(tried(C.text, raw, { stored, max: 2 }), [stored, null]);
  assert.equal(tried(C.text, 'a\uFFFDb\nd', { stored, max: 2 })[0], null);
});

test('only the own fields of a form count, and who acts must be a person of the folder', async () => {
  assert.equal(C.has({}, 'constructor'), false);
  assert.equal(C.field(null, 'a'), undefined);
  const m = (await world()).repo.model;
  assert.equal(C.actorId(m, { person: '1' }), '1');
  for (const a of [null, {}, { person: null }, { person: '9' }, { person: 1 }]) assert.equal(C.actorId(m, a), null);
});

// @relation(STO-0022, scope=function)
test('what waits for a file says how it is known and what helps', async () => {
  const w = await world({}, { a: 'bogus = 1\n', b: 'bogus = 1\n', c: '' });
  await w.outside('tasks/items/d.toml', 'not TOML');
  await w.outside('tasks/items/e.toml', 'not TOML');
  await w.repo.refresh();
  const m = w.repo.model, P = (x) => 'tasks/items/' + x + '.toml';
  const busy = { files: { get: (p) => (/[xy]\.toml$/.test(p) ? { unreadable: true } : w.repo.files.get(p)) } };
  const say = (ids) => { try { C.waitFor(busy, m, ids.map(P), 'It waits', (n) => (n === 1 ? 'one' : 'many')); } catch (e) { refused('Unreadable')(e); return e.message.replace(/tasks\/items\/(\w+)\.toml/g, '$1'); } return null; };
  assert.equal(say([]), null);
  assert.equal(say(['a']), 'It waits while a is only partly understood: one. Fix that file first: its problems say what is wrong.');
  assert.equal(say(['b', 'a', 'a']), 'It waits while a and b are only partly understood: many. Fix those files first: their problems say what is wrong.');
  assert.equal(say(['d']), 'It waits while d is not understood: one. Fix or remove that file first.');
  assert.equal(say(['d', 'e']), 'It waits while d and e are not understood: many. Fix or remove those files first.');
  assert.match(say(['x']), /^It waits while x could not be read just now: one\. Try again in a moment: .* using it\.$/);
  assert.match(say(['x', 'y']), /using them\.$/);
  assert.equal(say(['a', 'd']), 'It waits while d is not understood and a is only partly understood: many. Fix or remove the one not understood and fix the one only partly understood (its problems say what is wrong).');
  assert.match(say(['a', 'b', 'd', 'e', 'x', 'y']), /Fix or remove the files not understood, fix the files .* \(their problems .*\), and try again .* using them\.$/);
  assert.match(say(['d', 'e', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7']), /f1, f2, f3, f4, f5 and 2 more are only partly/);
  assert.deepEqual(C.blockedFiles(m, ['task'], P('a')), ['b', 'd', 'e'].map(P));
  assert.deepEqual(C.blockedFiles(m, ['settings']), []);
});

// @relation(STO-0007, scope=function)
test('need: a role is a text of the actor itself', () => {
  for (const role of [['admin'], { toString: () => 'admin' }, new String('admin'), 2, true]) assert.throws(() => C.need({ role }, 'editor'), refused('Forbidden'), String(role));
  assert.throws(() => C.need(Object.create({ role: 'admin' }), 'editor'), refused('Forbidden'));
  assert.equal(C.given({ a: undefined }, 'a'), false);
  assert.equal(C.given({ a: null }, 'a'), true);
  assert.equal(C.given(Object.create({ a: 1 }), 'a'), false);
});
