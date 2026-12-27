// The settings an administrator changes on the Settings page: organisation, time zone, roles.
// @relation(STO-0007, scope=file)
// @relation(STO-0016, scope=file)
// @relation(STO-0021, scope=file)
// @relation(STO-0031, scope=file)
// @relation(STO-0032, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const { Repo } = require('../app/js/repo.js');
const { MemoryStorage } = require('../app/js/storage.js');
const S = require('../app/js/services/settings.js');
const L = require('../app/js/services/people.js');
const W = require('../app/js/ui/who.js');

const ADMIN = { person: '1', role: 'admin' };
const EDITOR = { person: '2', role: 'editor' };
const VIEWER = { person: '3', role: 'viewer' };
const PEOPLE = 'schema = 1\n[[people]]\nid = "1"\nref = "CSA"\n[[people]]\nid = "2"\nref = "JPM"\n[[people]]\nid = "3"\nref = "RMS"\n[[people]]\nid = "4"\nref = "ANA"\n';
const SETTINGS = 'schema = 1\norganisation = "Org"\ntime_zone = "Europe/Lisbon"\n\n[counters]\n2026 = 7\n\n[roles]\n1 = "admin"\n2 = "editor"\n3 = "viewer"\n';

async function world(files = {}, opts = {}) {
  let t = Date.UTC(2026, 0, 1);
  const all = Object.assign({ 'people.toml': PEOPLE, 'settings.toml': SETTINGS }, files);
  Object.keys(all).forEach((k) => { if (all[k] === null) delete all[k]; }); // null: no such file
  const storage = new MemoryStorage(all);
  if (opts.failWrite) storage.write = async () => { throw new Error('disk full'); };
  const repo = new Repo(storage, { now: () => (t += 1000) });
  await repo.load();
  return { repo, storage };
}
const refused = (name, re) => (e) => e.name === name && (!re || re.test(e.message));

test('organisation and time zone: saved, counters and roles kept as they were', async () => {
  const { repo, storage } = await world();
  const s = await S.save_settings(repo, ADMIN, { organisation: '  Ministério   da <Ação>  ', time_zone: ' Europe/Paris ' });
  assert.equal(s.organisation, 'Ministério   da <Ação>', 'stripped at the ends');
  assert.equal(s.time_zone, 'Europe/Paris');
  assert.equal(repo.model.timeZone, 'Europe/Paris');
  assert.equal(repo.model.settings.counters['2026'], 7);
  assert.equal(repo.model.settings.roles['2'], 'editor');
  assert.match(storage.files['settings.toml'].text, /\[counters\]\n2026 = 7\n/);
});

test('an empty time zone means Europe/Lisbon; an unknown one, too long or a null character is refused per field', async () => {
  const { repo } = await world();
  await S.save_settings(repo, ADMIN, { organisation: '', time_zone: '' });
  assert.equal(repo.model.settings.time_zone, '');
  assert.equal(repo.model.timeZone, 'Europe/Lisbon');
  await assert.rejects(S.save_settings(repo, ADMIN, { time_zone: 'Mars/Base' }), (e) => e.name === 'FormError' && /time zone such as Europe\/Lisbon/.test(e.errors.time_zone[0]));
  await assert.rejects(S.save_settings(repo, ADMIN, { organisation: 'x'.repeat(201), time_zone: 'y'.repeat(65) }),
    (e) => e.name === 'FormError' && /At most 200 /.test(e.errors.organisation[0]) && /At most 64 /.test(e.errors.time_zone[0]));
  await S.save_settings(repo, ADMIN, { organisation: 'x'.repeat(200) });
  assert.equal(repo.model.settings.organisation.length, 200, 'exactly the maximum');
  await assert.rejects(S.save_settings(repo, ADMIN, { organisation: 'a\u0000b' }), refused('FormError', /Null characters/));
  await assert.rejects(S.save_settings(repo, ADMIN, { time_zone: '../../etc' }), refused('FormError'));
  await S.save_settings(repo, ADMIN, null);
  await S.save_settings(repo, ADMIN, { time_zone: 'Asia/Tokyo' });
  assert.equal(repo.model.settings.organisation.length, 200, 'a field not given stays');
});

test('only an administrator changes the settings; nothing is written otherwise', async () => {
  const { repo, storage } = await world();
  const before = storage.files['settings.toml'].text;
  for (const actor of [EDITOR, VIEWER, { person: '4', role: null }, null, { person: '1', role: 'Admin' }]) {
    await assert.rejects(S.save_settings(repo, actor, { organisation: 'X' }), refused('Forbidden'), JSON.stringify(actor));
    await assert.rejects(S.set_roles(repo, actor, { 4: 'admin' }), refused('Forbidden'), JSON.stringify(actor));
  }
  assert.equal(storage.files['settings.toml'].text, before);
});

test('roles: given, changed and taken away; the others kept, a role of a person that does not exist too', async () => {
  const { repo } = await world({ 'settings.toml': SETTINGS + '99 = "viewer"\n' });
  const roles = await S.set_roles(repo, ADMIN, { 4: 'editor', 3: '', 2: 'admin' });
  assert.deepEqual(Object.assign({}, roles), { 1: 'admin', 2: 'admin', 4: 'editor', 99: 'viewer' });
  assert.equal(W.roleOf(repo.model, '3'), null);
  await S.set_roles(repo, ADMIN, { 3: null });
  assert.equal(repo.model.settings.roles['3'], undefined);
});

test('roles: a person that does not exist, a value that is no role, or nothing to change are refused', async () => {
  const { repo, storage } = await world();
  const before = storage.files['settings.toml'].text;
  await assert.rejects(S.set_roles(repo, ADMIN, { 99: 'admin' }), (e) => e.name === 'FormError' && /no longer exists/.test(e.errors.role_99[0]));
  await assert.rejects(S.set_roles(repo, ADMIN, { 4: 'root' }), (e) => e.name === 'FormError' && /Choose one/.test(e.errors.role_4[0]));
  await assert.rejects(S.set_roles(repo, ADMIN, { 4: 'Admin' }), refused('FormError'), 'case counts');
  await assert.rejects(S.set_roles(repo, ADMIN, { constructor: 'admin' }), refused('FormError'));
  await assert.rejects(S.set_roles(repo, ADMIN, { __proto__: 'admin' }), refused('SettingsError', /Nothing to change/));
  for (const bad of [{}, null, undefined, [], 'admin']) await assert.rejects(S.set_roles(repo, ADMIN, bad), refused('SettingsError', /Nothing to change/));
  assert.equal(storage.files['settings.toml'].text, before);
});

test('roles: at least one administrator stays while any role is given (STO-0032); taking all away is allowed (STO-0031)', async () => {
  const { repo } = await world();
  await assert.rejects(S.set_roles(repo, ADMIN, { 1: 'editor' }), refused('SettingsError', /At least one person must be an administrator/));
  await assert.rejects(S.set_roles(repo, ADMIN, { 1: '' }), refused('SettingsError'));
  await S.set_roles(repo, ADMIN, { 1: '', 2: '', 3: '' });
  assert.equal(W.hasRoles(repo.model), false);
  assert.equal(W.roleOf(repo.model, '4'), 'admin', 'with no role anywhere, everyone is an administrator again');
});

test('a folder with no roles: whoever uses it gives the first ones; one must be an administrator', async () => {
  const { repo } = await world({ 'settings.toml': null });
  const actor = W.actor(repo.model, null);
  assert.deepEqual(actor, { person: null, role: 'admin' });
  await assert.rejects(S.set_roles(repo, actor, { 2: 'editor' }), refused('SettingsError'));
  await S.set_roles(repo, actor, { 2: 'admin', 3: 'viewer' });
  assert.deepEqual(W.actor(repo.model, null), { person: null, role: null }, 'from now on, the roles decide');
  assert.equal(repo.model.settings.time_zone, '');
});

test('a settings.toml with a problem is not written; a failed write leaves the model as it was', async () => {
  const { repo } = await world({ 'settings.toml': SETTINGS + '5 = "boss"\n' });
  assert.ok(repo.model.blocked.has('settings.toml'));
  await assert.rejects(S.save_settings(repo, ADMIN, { organisation: 'X' }), (e) => e.code === 'blocked');
  const failing = await world({}, { failWrite: true });
  await assert.rejects(S.set_roles(failing.repo, ADMIN, { 4: 'viewer' }), (e) => e.code === 'write');
  assert.equal(failing.repo.model.settings.roles['4'], undefined);
});

test('a person given a role can not be deleted until it is taken away here (STO-0021)', async () => {
  const { repo } = await world();
  await assert.rejects(L.delete_person(repo, ADMIN, '3'), /has the role viewer in this folder, so they can't be deleted\. Change the role in Settings first\./);
  await S.set_roles(repo, ADMIN, { 3: '' });
  await L.delete_person(repo, ADMIN, '3');
  assert.equal(repo.model.person.has('3'), false);
});

// @relation(STO-0039, scope=function)
test('a role is not given to a person deleted meanwhile in another tab', async () => {
  const w = await require('./services.js').world();
  await w.outside('people.toml', w.storage.files['people.toml'].text.replace(/\n\[\[people\]\]\nid = "4"\nref = "ANA"\n/, ''));
  await assert.rejects(S.set_roles(w.repo, ADMIN, { 4: 'editor' }), (e) => /no longer exists/.test(e.errors.role_4));
  assert.deepEqual(w.writes, []);
});

// @relation(STO-0032, scope=function)
test('roles: an administrator who is no person of the folder does not count as one, and that role can be taken away', async () => {
  const { world, SETTINGS } = require('./services.js');
  const w = await world({ 'settings.toml': SETTINGS + 'ghost = "admin"\n' });
  await assert.rejects(S.set_roles(w.repo, ADMIN, { 1: 'editor' }), (e) => e.name === 'SettingsError' && /At least one person must be an administrator/.test(e.message));
  await assert.rejects(S.set_roles(w.repo, ADMIN, { 1: '' }), (e) => e.name === 'SettingsError');
  await assert.rejects(S.set_roles(w.repo, ADMIN, { ghost: 'editor' }), (e) => /no longer exists/.test(e.errors.role_ghost));
  assert.deepEqual(w.writes, []);
  assert.deepEqual(Object.keys(await S.set_roles(w.repo, ADMIN, { ghost: '' })).sort(), ['1', '2', '3']);
  await assert.rejects(S.set_roles(w.repo, ADMIN, { ghost: '' }), (e) => /no longer exists/.test(e.errors.role_ghost));
  // every role taken away at once is still allowed (STO-0031), a role left to nobody of the folder is not
  const all = await world({ 'settings.toml': SETTINGS + 'ghost = "admin"\n' });
  await assert.rejects(S.set_roles(all.repo, ADMIN, { 1: '', 2: '', 3: '' }), (e) => e.name === 'SettingsError');
  assert.deepEqual(await S.set_roles(all.repo, ADMIN, { 1: '', 2: '', 3: '', ghost: '' }), Object.create(null));
});

// @relation(STO-0043, scope=function)
// @relation(STO-0045, scope=function)
test('roles while people.toml is not understood; a form of settings is compared with what it was drawn from', async () => {
  const { world, SETTINGS, PEOPLE } = require('./services.js');
  const w = await world();
  const seen = w.repo.seen('settings');
  await w.outside('people.toml', 'not TOML');
  await assert.rejects(S.set_roles(w.repo, ADMIN, { 2: 'admin' }), (e) => e.name === 'Unreadable' && /^The roles can't be changed while people\.toml is not understood: who the people are is not known\./.test(e.message));
  await w.outside('people.toml', PEOPLE);
  await w.outside('settings.toml', SETTINGS.replace('2026 = 7', '2026 = 8'));
  await w.repo.refresh();
  await assert.rejects(S.save_settings(w.repo, ADMIN, { organisation: 'x' }, seen), (e) => e.code === 'conflict' && e.overwrite === true);
  await assert.rejects(S.set_roles(w.repo, ADMIN, { 2: 'admin' }, seen), (e) => e.code === 'conflict');
  await S.save_settings(w.repo, ADMIN, { organisation: 'x', time_zone: undefined }, w.repo.seen('settings'));
  await S.set_roles(w.repo, ADMIN, { 2: 'admin' }, w.repo.seen('settings'));
  assert.match(w.storage.files['settings.toml'].text, /organisation = "x"\ntime_zone = "Europe\/Lisbon"\n\n\[counters\]\n2026 = 8\n\n\[roles\]\n1 = "admin"\n2 = "admin"/);
});
