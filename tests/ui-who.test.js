// "Who am I?", roles and what the page may show; the key of the choice per data folder.
// @relation(STO-0004, scope=file)
// @relation(STO-0007, scope=file)
// @relation(STO-0031, scope=file)
// @relation(STO-0033, scope=file)
// @relation(UI-0037, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../app/js/ui/who.js');
const M = require('../app/js/model.js');
const io = require('../app/js/toml-io.js');
// A model of the application with these roles; blocked: settings.toml also holds something not understood.
const PEOPLE = 'schema = 1\n' + [['1', 'CSA', 'Carla'], ['2', 'jpm'], ['3', 'Ana'], ['constructor', 'constructor']].map(([id, ref, name]) =>
  '[[people]]\nid = "' + id + '"\nref = "' + ref + '"\n' + (name ? 'name = "' + name + '"\n' : '')).join('');
const model = (roles, blocked) => M.build([io.parseFile('people.toml', PEOPLE), io.parseFile('settings.toml', 'schema = 1\n' + (blocked ? 'bogus = 1\n' : '') +
  '[roles]\n' + Object.keys(roles || {}).map((id) => id + ' = "' + roles[id] + '"\n').join(''))]);
const WITH_ROLES = { 1: 'admin', 2: 'editor', 3: 'viewer' };

test('a folder with roles: each person has the role settings.toml gives; one without has none', () => {
  const m = model(WITH_ROLES);
  assert.equal(W.hasRoles(m), true);
  assert.equal(W.roleOf(m, '1'), 'admin');
  assert.equal(W.roleOf(m, '2'), 'editor');
  assert.equal(W.roleOf(m, '3'), 'viewer');
  assert.equal(W.roleOf(m, 'constructor'), null, 'no role, whatever the id');
  assert.equal(W.roleOf(m, null), null, 'nobody chosen');
  assert.equal(W.roleOf(m, '99'), null, 'a person that does not exist');
  assert.equal(W.roleOf(m, '__proto__'), null);
});

test('a folder with no role at all: everyone is an administrator, also with nobody chosen (STO-0031)', () => {
  for (const settings of [null, undefined, {}]) {
    const m = model(settings);
    assert.equal(W.hasRoles(m), false, String(settings));
    for (const id of ['1', 'constructor', null, '99']) assert.equal(W.roleOf(m, id), 'admin', String(id));
  }
  const empty = M.build([]);
  assert.deepEqual(W.actor(empty, null), { person: null, role: 'admin' }, 'an empty folder can be started');
});

test('a role given to a person that does not exist still counts as "the folder gives roles"', () => {
  const m = model({ 99: 'admin' });
  assert.equal(W.hasRoles(m), true);
  assert.equal(W.roleOf(m, '1'), null);
});

test('while settings.toml is not fully read, its roles are not known: nobody becomes administrator for that', () => {
  const partly = model({ 1: 'admin' }, ['settings.toml']);
  assert.ok(partly.blocked.has('settings.toml'));
  assert.equal(W.hasRoles(partly), true);
  assert.equal(W.roleOf(partly, '1'), 'admin', 'what was read applies');
  assert.equal(W.roleOf(partly, '2'), null);
  const unread = model({}, ['settings.toml']);
  assert.ok(unread.blocked.has('settings.toml'));
  assert.equal(W.roleOf(unread, '1'), null);
});

test('actor: the person kept in the browser only when the folder has that person', () => {
  const m = model(WITH_ROLES);
  assert.deepEqual(W.actor(m, '2'), { person: '2', role: 'editor' });
  for (const raw of [null, undefined, '', '99', 1, {}, 'constructor ', '1 ']) assert.deepEqual(W.actor(m, raw), { person: null, role: null }, String(raw));
  assert.deepEqual(W.actor(m, 'toString'), { person: null, role: null }, 'a key of every object is no person');
});

test('permissions: by role; nothing at all in a folder open for reading only, whatever the role (STO-0004)', () => {
  assert.deepEqual(W.permissions({ role: 'admin' }, false), { edit: true, admin: true });
  assert.deepEqual(W.permissions({ role: 'editor' }, false), { edit: true, admin: false });
  assert.deepEqual(W.permissions({ role: 'viewer' }, false), { edit: false, admin: false });
  assert.deepEqual(W.permissions({ role: null }, false), { edit: false, admin: false });
  assert.deepEqual(W.permissions(null, false), { edit: false, admin: false });
  assert.deepEqual(W.permissions({ role: 'root' }, false), { edit: false, admin: false });
  for (const role of ['admin', 'editor', 'viewer', null]) assert.deepEqual(W.permissions({ role }, true), { edit: false, admin: false }, String(role));
});

test('the key of the choice is per folder: two folders, a read-only copy and the demonstration never share one', () => {
  const keys = ['demo', 'files:data', 'folder:abc', 'folder:abd', 'files:Data'].map(W.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.every((k) => k.startsWith(W.PREFIX)));
});

const byRef = (a, b) => a.toLowerCase().localeCompare(b.toLowerCase());

test('labels and the menu: the roles of the original; people by reference, then id', () => {
  assert.equal(W.label('admin'), 'Administrator');
  assert.equal(W.label('editor'), 'Editor');
  assert.equal(W.label('viewer'), 'Viewer');
  for (const x of [null, undefined, 'constructor', 'toString', '']) assert.equal(W.label(x), 'no role');
  const m = model(WITH_ROLES);
  assert.deepEqual(W.options(m, byRef).map((o) => o.label), ['Ana', 'constructor', 'CSA - Carla', 'jpm']);
  assert.deepEqual(W.options({ people: [], settings: {}, person: new Map() }, byRef), []);
});

// @relation(UI-0037, scope=function)
test('what may be changed: the role, and for a record of a restricted folder the state of that folder', async () => {
  const { joined, board } = require('./folders.js');
  const ws = await joined(undefined, board()), m = ws.model, yes = { role: 'editor' }, F = (state) => [{ key: 'board', state }];
  const may = (r, a = yes, ro = false, f = F('open')) => W.canEdit(m, a, ro, f, r);
  const a = m.task.get('a'), x = m.task.get('x'), l = m.list.get('b1'), p = m.people[0];
  for (const r of [null, a, x, l, p, m.list.get('1')]) {
    for (const role of ['admin', 'editor']) assert.equal(may(r, { role }), true);
    for (const role of ['viewer', null]) assert.equal(may(r, { role }), false);
  }
  for (const state of ['read-only', 'unavailable']) assert.deepEqual([may(a, yes, false, F(state)), may(x, yes, false, F(state)), may(l, yes, false, F(state)), may(p, yes, false, F(state))], [true, false, false, true], state);
  assert.equal(may(x, yes, false, []), false, 'detached');
  // the base open for reading only: a restricted folder may still be written
  assert.deepEqual([may(a, yes, true), may(null, yes, true), may(x, yes, true)], [false, false, true]);
  assert.equal(may({ id: 'a' }), false, 'a record of before the folder was read again');
});
