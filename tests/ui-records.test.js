// The pages of lists, tags, people, titles and settings drawn in Node: none, one, many; each role; read only; a refused
// form; hostile values; what each action and form writes.
// @relation(LST-0001, scope=file)
// @relation(LST-0002, scope=file)
// @relation(LST-0003, scope=file)
// @relation(PPL-0001, scope=file)
// @relation(PPL-0002, scope=file)
// @relation(ALR-0006, scope=file)
// @relation(STO-0032, scope=file)
// @relation(STO-0040, scope=file)
// @relation(STO-0041, scope=file)
// @relation(SEC-0004, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../app/js/ui/pages/lists.js');
const P = require('../app/js/ui/pages/people.js');
const S = require('../app/js/ui/pages/settings.js');
const { pages, clean, HOSTILE } = require('./pages.js');

const PAGES = { 'lists:list': L.list, 'lists:create': L.create, 'lists:edit': L.edit, 'people:list': P.people, 'people:create': P.personNew,
  'people:edit': P.personEdit, 'titles:list': P.titles, 'titles:create': P.titleNew, 'titles:edit': P.titleEdit, settings: S };
const open = (files, tasks) => pages(PAGES, files, tasks);
const none = { 'people.toml': 'schema = 1\n', 'tasks/tasks.toml': 'schema = 1\n', 'settings.toml': 'schema = 1\n' };

test('none: each list page says so, and Settings asks for people before roles', async () => {
  const p = await open(none);
  assert.match(p.open('#/lists', { person: null }).html, /No lists yet\.[\s\S]*No tags yet\./);
  assert.match(p.open('#/people', { person: null }).html, /No people yet\./);
  assert.match(p.open('#/titles', { person: null }).html, /No titles yet\./);
  assert.match(p.open('#/settings', { person: null }).html, /There are no people yet/);
});

test('many: lists in their order with their open tasks, tags; people and titles sorted', async () => {
  const p = await open({}, { a: 'list = "1"\ntags = ["x"]\nassignee = "1"\n', b: 'list = "1"\nstatus = "done"\n' });
  const html = p.open('#/lists').html;
  assert.match(html, />Work<[\s\S]*<td class="num">1<\/td>[\s\S]*>Home</);
  assert.match(html, /#x<\/a> <span class="muted">1</);
  const people = p.open('#/people').html;
  assert.ok(people.indexOf('>ANA<') < people.indexOf('>CSA<'));
  assert.match(people, /assignee=1">1</);
  assert.match(p.open('#/titles').html, />Dr\.<[\s\S]*>Eng\.</);
});

test('who may see which control', async () => {
  const p = await open();
  for (const [person, edit, admin] of [['1', true, true], ['2', true, false], ['3', false, false]]) {
    assert.equal(/New list/.test(p.open('#/lists', { person }).html), edit);
    assert.equal(/New person/.test(p.open('#/people', { person }).html), edit);
    assert.equal(/New title/.test(p.open('#/titles', { person }).html), edit);
    for (const hash of ['#/lists/1/edit', '#/people/2/edit', '#/titles/2/edit']) {
      const v = p.open(hash, { person });
      assert.equal(/<h1>Not allowed/.test(v.html), !edit, hash + person);
      assert.equal(/form="record-delete-form"/.test(v.html), admin, hash + person);
    }
    for (const hash of ['#/lists/new', '#/people/new', '#/titles/new']) assert.equal(/<h1>Not allowed/.test(p.open(hash, { person }).html), !edit);
    const s = p.open('#/settings', { person }).html;
    assert.equal(/data-form="organisation"/.test(s), admin);
    assert.equal(/data-form="roles"/.test(s), admin);
    assert.match(s, /data-action="close-folder"/);
  }
  assert.match(p.open('#/settings', { readOnly: true }).html, /for reading only/);
  for (const hash of ['#/lists/zz/edit', '#/people/zz/edit', '#/titles/zz/edit']) assert.match(p.open(hash).html, /Not found/);
});

// @relation(UI-0040, scope=function)
test('Settings says who holds the rights, and links the licence and the source, for every role and read only', async () => {
  const p = await open();
  const want = /<dt>Licence<\/dt><dd>© 2026 ABS · <a href="LICENSE\.txt" target="_blank" rel="noopener noreferrer">EUPL-1\.2<\/a> · <a href="https:\/\/github\.com\/istabs\/TABS" target="_blank" rel="noopener noreferrer">Source<\/a><\/dd>/;
  for (const how of [{ person: '1' }, { person: '2' }, { person: '3' }, { person: null }, { readOnly: true }]) assert.match(p.open('#/settings', how).html, want);
  // opened as a file of the computer there is no LICENSE.txt, only LICENSE
  globalThis.location = { protocol: 'file:' };
  try { assert.match(p.open('#/settings').html, /<a href="LICENSE" target="_blank"/); } finally { delete globalThis.location; }
});

test('hostile values stay text on every page', async () => {
  const h = JSON.stringify(HOSTILE);
  const p = await open({
    'people.toml': 'schema = 1\n\n[[titles]]\nid = "1"\nname = ' + h + '\n\n[[people]]\nid = "1"\nref = ' + h + '\nname = ' + h + '\norganisation = ' + h + '\nrole = ' + h + '\ntitle = "1"\n',
    'tasks/tasks.toml': 'schema = 1\n\n[[lists]]\nid = "1"\nname = ' + h + '\nposition = 1\n',
    'settings.toml': 'schema = 1\norganisation = ' + h + '\n'
  }, { a: 'tags = [' + h + ']\n' });
  for (const hash of ['#/lists', '#/lists/1/edit', '#/people', '#/people/1/edit', '#/titles', '#/titles/1/edit', '#/settings'])
    clean(assert, p.open(hash, { person: null, folderName: HOSTILE }).html);
});

test('a list: new, refused, changed, moved, deleted', async () => {
  const p = await open();
  const v = p.open('#/lists/new');
  await v.send('list', { name: ' work ', colour: 'red' });
  assert.equal(v.refused.name, 'FormError');
  assert.match(v.render(), /has-error[\s\S]*field-error/);
  await v.send('list', { name: 'Errands', colour: 'red' });
  assert.equal(p.w.repo.model.lists.length, 3);
  const all = p.open('#/lists');
  const names = () => p.w.repo.model.lists.slice().sort((a, b) => a.position - b.position).map((l) => l.name);
  assert.match(all.html, /id="up-1"[^>]* disabled/);
  await all.act('up', { 'data-id': '2' });
  assert.deepEqual(names(), ['Home', 'Work', 'Errands']);
  await all.act('down', { 'data-id': '2' });
  assert.deepEqual(names(), ['Work', 'Home', 'Errands']);
  await all.act('down', { 'data-id': '2' });
  assert.deepEqual(names(), ['Work', 'Errands', 'Home']);
  const n = p.w.writes.length;
  await all.act('up', { 'data-id': '1' });
  await all.act('down', { 'data-id': 'zz' });
  assert.equal(p.w.writes.length, n);
  const e = p.open('#/lists/2/edit');
  await e.send('list', { name: 'House', colour: 'blue', archived: 'on' });
  assert.equal(p.w.repo.model.list.get('2').archived, true);
  await e.send('delete', {});
  assert.equal(p.w.repo.model.list.has('2'), false);
});

test('a list changed elsewhere and read again meanwhile is not written over (STO-0045)', async () => {
  const p = await open();
  const v = p.open('#/lists/1/edit');
  await p.w.outside('tasks/tasks.toml', 'schema = 1\n\n[[lists]]\nid = "1"\nname = "Theirs"\nposition = 1\n');
  await p.w.repo.refresh();
  await v.send('list', { name: 'Mine', colour: 'red' });
  assert.equal(v.refused.code, 'conflict');
  assert.equal(p.w.repo.model.list.get('1').name, 'Theirs');
});

test('a list with tasks cannot be deleted and is not', async () => {
  const p = await open({}, { a: 'list = "1"\n' });
  const v = p.open('#/lists/1/edit');
  await v.send('delete', {});
  assert.equal(v.refused.name, 'InUse');
  assert.equal(p.w.repo.model.list.has('1'), true);
});

test('people and titles: saved, refused, deleted', async () => {
  const p = await open();
  const v = p.open('#/people/new');
  await v.send('person', { ref: 'csa', name: '', title: '', organisation: '', role: '' });
  assert.equal(v.refused.name, 'FormError');
  assert.match(v.render(), /value="csa"/);
  await v.send('person', { ref: 'NEW', name: 'N', title: '2', organisation: 'O', role: 'R' });
  assert.equal(p.w.repo.model.people.length, 5);
  assert.match(v.said.at(-1), /Saved 'NEW - N'\./);
  const t = p.open('#/titles/new');
  await t.send('title', { name: 'Mr.' });
  assert.equal(p.w.repo.model.titles.length, 3);
  await p.open('#/titles/2/edit').send('delete', {});
  assert.equal(p.w.repo.model.title.has('2'), true, 'in use');
  await p.open('#/people/4/edit').send('delete', {});
  assert.equal(p.w.repo.model.person.has('4'), false);
});

test('a title that does not exist is kept by a save of the person', async () => {
  const p = await open({ 'people.toml': 'schema = 1\n\n[[people]]\nid = "1"\nref = "A"\ntitle = "77"\n', 'settings.toml': 'schema = 1\n' });
  const v = p.open('#/people/1/edit', { person: null });
  assert.match(v.html, /<option value="77" selected>77 \(not found\)/);
});

test('settings: the organisation, the reminders and only the roles that changed', async () => {
  const p = await open();
  const v = p.open('#/settings');
  await v.send('organisation', { organisation: 'New Org', time_zone: 'Europe/Paris' });
  assert.equal(p.w.repo.model.settings.organisation, 'New Org');
  const d = p.open('#/settings');
  await d.send('defaults', { remind_at: '', remind_before: '30' });
  assert.deepEqual([p.w.repo.model.defaults.remind_before, p.w.repo.model.remind_at_given], [30, null]);
  await p.open('#/settings').send('defaults', { remind_at: '', remind_before: '-1' });
  const r = p.open('#/settings');
  const n = p.w.writes.length;
  await r.send('roles', { role_1: 'admin', role_2: 'editor', role_3: 'viewer', role_4: '' });
  assert.match(r.said.at(-1), /Nothing to change/);
  assert.equal(p.w.writes.length, n);
  await r.send('roles', { role_1: 'admin', role_2: 'editor', role_3: 'editor', role_4: '' });
  assert.equal(p.w.repo.model.settings.roles['3'], 'editor');
  assert.deepEqual(S.changedRoles(p.w.repo.model, { role_3: 'editor', role_4: 'viewer', other: 'x' }), { 4: 'viewer' });
});

test('settings refused: the form keeps what was typed', async () => {
  const p = await open();
  const v = p.open('#/settings');
  await v.send('organisation', { organisation: 'x', time_zone: 'Mars/Base' });
  assert.equal(v.refused.name, 'FormError');
  assert.match(v.render(), /value="Mars\/Base"[\s\S]*field-error/);
});

// @relation(STO-0053, scope=function)
// @relation(UI-0038, scope=function)
test('Settings lists the restricted folders with their state: none, one, many; each role; a hostile name is text', async () => {
  const p = await open(), html = (o) => p.open('#/settings', o).html, f = (key, state, label) => ({ key, state, label: label || key });
  assert.doesNotMatch(html({}), /Restricted folders/, 'where none can be attached nothing is said');
  for (const person of ['1', '2', '3', null]) {
    const none = html({ person, canAttach: true });
    assert.match(none, /<h2>Restricted folders<\/h2>/);
    assert.match(none, /data-action="attach-folder"/);
    assert.doesNotMatch(none, /class="data folders"/);
  }
  const many = html({ canAttach: true, folders: [f('a', 'open'), f('b', 'read-only'), f('c', 'unavailable', HOSTILE)] });
  clean(assert, many);
  assert.match(many, /<td>a<\/td><td>open<\/td><td><button type="button" data-action="detach-folder" data-key="a"/);
  assert.match(many, /<td>b<\/td><td>can only be read<\/td><td><button type="button" data-action="retry-folder" data-key="b"/);
  assert.match(many, /<td>unavailable<\/td>/);
  assert.equal((many.match(/data-action="detach-folder"/g) || []).length, 3);
  const demo = html({ folders: [f('a', 'open')] });
  assert.match(demo, /detach-folder/);
  assert.doesNotMatch(demo, /data-action="attach-folder"/);
});
