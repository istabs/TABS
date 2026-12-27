// People and titles (services/people.js).
// @relation(PPL-0002, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/js/services/people.js');
const S = require('../app/js/services/settings.js');
const { ADMIN, EDITOR, PEOPLE, SETTINGS, world, refused, code, form, forbidden } = require('./services.js');

// @relation(STO-0007, scope=function)
test('who may: an editor adds and changes; only an administrator deletes', async () => {
  const w = await world();
  await forbidden(w, [(x) => P.save_person(w.repo, x, null, { ref: 'X' }), (x) => P.save_title(w.repo, x, null, { name: 'X' }), (x) => P.delete_person(w.repo, x, '4'), (x) => P.delete_title(w.repo, x, '2')]);
  await forbidden(w, [(x) => P.delete_person(w.repo, x, '4'), (x) => P.delete_title(w.repo, x, '2')], [EDITOR]);
});

test('a person: added, changed, fields not given kept; titles stay', async () => {
  const w = await world();
  const p = await P.save_person(w.repo, EDITOR, null, { ref: '  M  J ', name: ' Maria ', title: '2', organisation: 'Org', role: 'Head' });
  assert.deepEqual([p.ref, p.name, p.title, p.organisation, p.role], ['M J', 'Maria', '2', 'Org', 'Head']);
  const c = await P.save_person(w.repo, EDITOR, '1', { name: 'Carla Sá' });
  assert.deepEqual([c.ref, c.name, c.title], ['CSA', 'Carla Sá', '1']);
  assert.equal((await P.save_person(w.repo, EDITOR, '1', { title: '' })).title, null);
  assert.equal(w.repo.model.titles.length, 2);
  assert.deepEqual(new Set(w.writes), new Set(['people.toml']));
});

test('a person: what is refused', async () => {
  const w = await world();
  const no = (id, fields, errors) => assert.rejects(P.save_person(w.repo, EDITOR, id, fields), form(errors), JSON.stringify(fields));
  await no(null, {}, { ref: /required/ });
  await no('1', { ref: ' ' }, { ref: /required/ });
  await no(null, { ref: ' csa ' }, { ref: /already a person with the reference 'csa'/ });
  await no('1', { ref: 'x'.repeat(31), name: 'x'.repeat(201), organisation: 'x'.repeat(101), role: 'x'.repeat(101), title: '9' },
    { ref: /30/, name: /200/, organisation: /100/, role: /100/, title: /Choose/ });
  await assert.rejects(P.save_person(w.repo, EDITOR, '9', { ref: 'x' }), refused('NotFound', /That person no longer exists/));
  assert.equal((await P.save_person(w.repo, EDITOR, '1', { ref: 'x'.repeat(30) })).ref.length, 30);
  assert.equal((await P.save_person(w.repo, EDITOR, '2', { ref: 'jpm' })).ref, 'jpm', 'its own in other capitals');
});

// @relation(STO-0040, scope=function)
test('a title that does not exist, sent back, is kept', async () => {
  const w = await world({ 'people.toml': PEOPLE.replace('title = "1"', 'title = "9"') });
  assert.equal((await P.save_person(w.repo, EDITOR, '1', { ref: 'CSA', title: '9', name: 'New' })).title, '9');
});

// @relation(STO-0021, scope=function)
// @relation(STO-0022, scope=function)
// @relation(STO-0030, scope=function)
test('a person is deleted only when nothing uses them; who completed a task may go', async () => {
  const w = await world({}, { a: 'assignee = "4"\nlinks = ["person:4"]\n', b: 'status = "done"\ncreated_by = "4"\ndone_by = "4"\n' });
  await assert.rejects(P.delete_person(w.repo, ADMIN, '4'), (e) => refused('InUse', /'ANA' is named by 1 task/)(e) && e.blockers.length === 1);
  await w.outside('tasks/items/a.toml', 'schema = 1\ntitle = "a"\nlinks = ["person:4"]\n');
  await assert.rejects(P.delete_person(w.repo, ADMIN, '4'), refused('InUse'));
  await w.outside('tasks/items/a.toml', 'not TOML');
  await assert.rejects(P.delete_person(w.repo, ADMIN, '4'), refused('Unreadable', /a\.toml is not understood/));
  await w.outside('tasks/items/a.toml', 'schema = 1\ntitle = "a"\n');
  await w.outside('settings.toml', SETTINGS + '4 = "boss"\n');
  await assert.rejects(P.delete_person(w.repo, ADMIN, '4'), refused('Unreadable', /settings\.toml is only partly understood/));
  await w.outside('settings.toml', SETTINGS);
  await P.delete_person(w.repo, ADMIN, '4');
  assert.equal(w.repo.model.person.has('4'), false);
  await assert.rejects(P.delete_person(w.repo, ADMIN, '3'), refused('InUse', /'RMS' has the role viewer in this folder.*Settings first/));
  await S.set_roles(w.repo, ADMIN, { 3: '' });
  await P.delete_person(w.repo, ADMIN, '3');
  for (const bad of ['3', null]) await assert.rejects(P.delete_person(w.repo, ADMIN, bad), refused('NotFound'));
});

// @relation(LNK-0002, scope=function)
test('nobody is deleted in a folder ContractMgr2 also uses: its records are not read here', async () => {
  for (const f of ['contracts/1.toml', 'tenders/1.toml', 'scopes-history.toml']) {
    const w = await world({ [f]: 'schema = 1\n' });
    await assert.rejects(P.delete_person(w.repo, ADMIN, '4'), refused('InUse', /also ContractMgr2's/), f);
    assert.deepEqual(w.writes, []);
    await P.delete_title(w.repo, ADMIN, '2');
  }
  const w = await world();
  const list = w.storage.list.bind(w.storage);
  w.storage.list = async () => { w.storage.list = list; throw new Error('busy'); }; // only the first time
  await assert.rejects(P.delete_person(w.repo, ADMIN, '4'), refused('ReadFailed', /nothing was saved: busy\.$/));
  w.storage.list = async () => { throw new Error('no permission.'); };
  await assert.rejects(P.delete_person(w.repo, ADMIN, '4'), refused('ReadFailed', /nothing was saved: no permission\.$/));
});

test('titles: added, renamed, refused, deleted when nobody holds them', async () => {
  const w = await world();
  const t = await P.save_title(w.repo, EDITOR, null, { name: ' Prof.  Dr. ' });
  assert.equal(t.name, 'Prof. Dr.');
  assert.equal((await P.save_title(w.repo, EDITOR, '1', { name: 'Engineer' })).name, 'Engineer');
  for (const [fields, re] of [[{}, /required/], [{ name: 'x'.repeat(51) }, /50/], [{ name: 'DR.' }, /already a title 'DR\.'/]]) await assert.rejects(P.save_title(w.repo, EDITOR, null, fields), form({ name: re }));
  await assert.rejects(P.save_title(w.repo, EDITOR, '9', { name: 'x' }), refused('NotFound'));
  await assert.rejects(P.delete_title(w.repo, ADMIN, '1'), (e) => refused('InUse', /'Engineer' is held by 1 person/)(e) && e.blockers[0].id === '1');
  await P.delete_title(w.repo, ADMIN, '2');
  assert.equal(w.repo.model.title.has('2'), false);
  for (const bad of ['2', null]) await assert.rejects(P.delete_title(w.repo, ADMIN, bad), refused('NotFound'));
  // one given to a person meanwhile, in another tab
  const other = await world();
  await other.outside('people.toml', PEOPLE.replace('ref = "ANA"', 'ref = "ANA"\ntitle = "2"'));
  await assert.rejects(P.delete_title(other.repo, ADMIN, '2'), refused('InUse', /'Dr\.' is held by 1 person/));
});

test('a change made elsewhere, a broken file and a failed write', async () => {
  const w = await world();
  await w.outside('people.toml', PEOPLE + '# by hand\n');
  await assert.rejects(P.save_person(w.repo, EDITOR, '1', { name: 'x' }), code('conflict'));
  await w.outside('people.toml', PEOPLE + 'bogus = 1\n');
  await w.repo.refresh();
  await assert.rejects(P.save_title(w.repo, EDITOR, null, { name: 'x' }), code('blocked'));
  const f = await world();
  f.storage.fail = () => true;
  await assert.rejects(P.delete_person(f.repo, ADMIN, '4'), code('write'));
  assert.ok(f.repo.model.person.has('4'));
});

// @relation(STO-0043, scope=function)
// @relation(STO-0045, scope=function)
test('a person in a file that is not understood is not said to be gone; a form is compared with what it was drawn from', async () => {
  const w = await world();
  const seen = w.repo.seen('people');
  await w.outside('people.toml', PEOPLE.replace('ref = "ANA"', 'ref = 4'));
  await w.repo.refresh();
  for (const f of [() => P.save_person(w.repo, EDITOR, '4', { name: 'x' }), () => P.delete_person(w.repo, ADMIN, '4')]) {
    await assert.rejects(f(), refused('Unreadable', /^That person can't be changed while people\.toml is only partly understood: what it holds is not known\. Fix that file first/));
  }
  await assert.rejects(P.save_person(w.repo, EDITOR, 'nope!', { name: 'x' }), refused('NotFound'));
  await w.outside('people.toml', 'not TOML');
  await w.repo.refresh();
  for (const f of [() => P.save_title(w.repo, EDITOR, '1', { name: 'x' }), () => P.delete_title(w.repo, ADMIN, '2')]) await assert.rejects(f(), refused('Unreadable', /^That title can't be changed while people\.toml is not understood/));
  await w.outside('people.toml', PEOPLE.replace('Carla', 'Changed elsewhere'));
  await w.repo.refresh();
  await assert.rejects(P.save_person(w.repo, EDITOR, '2', { name: 'x' }, seen), (e) => code('conflict')(e) && e.overwrite === true);
  await assert.rejects(P.save_title(w.repo, EDITOR, '1', { name: 'x' }, seen), code('conflict'));
  const p = await P.save_person(w.repo, EDITOR, '2', { name: 'x', ref: undefined, title: undefined }, w.repo.seen('people'));
  assert.deepEqual([p.ref, p.name, w.repo.model.person.get('1').name], ['JPM', 'x', 'Changed elsewhere']);
});
