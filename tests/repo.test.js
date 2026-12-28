// The repository (repo.js): reading the folder, conflicts with changes made outside, blocked and read-only folders,
// a write that fails half way, and reading again what changed.
// @relation(STO-0006, scope=file)
// @relation(STO-0020, scope=file)
// @relation(STO-0014, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const { Repo, RepoError } = require('../app/js/repo.js');
const { MemoryStorage, FileListStorage } = require('../app/js/storage.js');
const io = require('../app/js/toml-io.js');
const M = require('../app/js/model.js');
const example = require('./example.js');

const LISTS = 'schema = 1\n\n[[lists]]\nid = "1"\nname = "Acme"\n';
const PEOPLE = 'schema = 1\n\n[[people]]\nid = "1"\nref = "CSA"\n';

function folder(extra = {}) {
  return new MemoryStorage(Object.assign({ 'tasks/tasks.toml': LISTS, 'people.toml': PEOPLE }, extra));
}
// A storage whose writes fail from the nth on (1 is the first).
function failing(storage, from) {
  let n = 0;
  const write = storage.write.bind(storage);
  storage.write = async (p, t) => { if (++n >= from) throw new Error('disk full'); return write(p, t); };
  return storage;
}
const list = (repo, name) => ({ kind: 'lists', data: { lists: [{ id: '1', name }] } });

test('load: the example folder gives the model the loader of the tests gives', async () => {
  const storage = new MemoryStorage(example.texts());
  storage.files['.DS_Store'] = storage.files['tasks/.DS_Store'] = storage.files['tasks/items/.gitkeep'] = { text: 'x', lastModified: 1 };
  storage.files['notes.txt'] = { text: 'x', lastModified: 1 };
  // what Chrome keeps beside a file while another tab or person writes it (Gate A)
  storage.files['tasks/items/1.toml.crswap'] = storage.files['tasks/tasks.toml.crswap'] = storage.files['people.toml.crswap'] = { text: 'half', lastModified: 1 };
  const repo = new Repo(storage), m = await repo.load(), expected = M.build(example.files());
  assert.equal(m.tasks.length, 10);
  assert.equal(m.lists.length, 4);
  assert.deepEqual(m.problems, []);
  assert.deepEqual([...m.task.keys()], [...expected.task.keys()]);
  assert.equal([...repo.files.keys()].some((p) => /DS_Store|gitkeep|notes|crswap/.test(p)), false);
});

// @relation(LNK-0002, scope=function)
test('load: an empty folder, a folder where a file should be and the reverse, a file too large, names that are not ids', async () => {
  assert.deepEqual((await new Repo(new MemoryStorage()).load()).problems, []);
  const m = await new Repo(folder({
    'tasks/items/sub/1.toml': 'schema = 1\n', 'tasks/old/1.toml': 'schema = 1\n', 'tasks/items/.hidden': 'x', 'tasks/.git/x': 'x',
    'tasks/items/12 (conflicted copy).toml': 'schema = 1\n', 'tasks/items/<id>.toml': 'schema = 1\ntitle = "x"\n',
    'tasks/items/1.toml': 'schema = 1\ntitle = "x"\n' + '# ' + 'x'.repeat(io.MAX_FILE) + '\n', 'settings.toml/x': 'y', 'contracts/1.toml': 'not TOML',
  })).load();
  const messages = m.problems.map((p) => p.file + ': ' + p.message);
  const has = (start) => assert.ok(messages.some((s) => s.startsWith(start)), start + '\n' + messages.join('\n'));
  has('tasks/items/sub: is a folder: the application reads no folder inside tasks/items/');
  has('tasks/old: is a folder: the application reads no folder inside tasks/');
  has('settings.toml: is a folder, not a file');
  has('tasks/items/12 (conflicted copy).toml: has a name that is not an id');
  has('tasks/items/<id>.toml: has a name that is not an id');
  has('tasks/items/1.toml: is larger than 5 MB');
  assert.equal(messages.length, 6);
  assert.equal(m.tasks.length, 0);
  assert.ok(m.blocked.has('tasks/items/1.toml'));
  // a file named as a folder of the application
  for (const name of ['tasks', 'tasks/items']) {
    const bad = await new Repo(new MemoryStorage({ [name]: 'x' })).load();
    assert.deepEqual(bad.problems.map((p) => p.level + ' ' + p.file), ['error ' + name]);
    assert.match(bad.problems[0].message, /^is a file, not a folder/);
  }
});

// Gate A: macOS and Windows open "Tasks" when asked for "tasks", so a save would go into a folder the reading never
// lists, and the tasks would seem to vanish.
// @relation(STO-0014, scope=function)
test('load: the folder of the tasks written with other capitals is reported, not passed over in silence', async () => {
  for (const [path, folder] of [['Tasks/items/1.toml', 'Tasks'], ['TASKS/tasks.toml', 'TASKS'], ['tasks/Items/1.toml', 'tasks/Items']]) {
    const m = await new Repo(new MemoryStorage({ [path]: 'schema = 1\ntitle = "x"\n' })).load();
    assert.deepEqual(m.problems.map((p) => [p.level, p.file]), [['error', folder]], path);
    assert.equal(m.problems[0].message, 'is the folder ' + folder.toLowerCase() + ' written with other capitals, so what it holds is not read: rename it to ' + folder.toLowerCase());
    assert.equal(m.tasks.length, 0);
  }
  // other folders at the top are not the application's, whatever their name
  assert.deepEqual((await new Repo(new MemoryStorage({ 'Tasks2/items/1.toml': 'x', 'task/items/1.toml': 'x', 'Contracts/1.toml': 'x' })).load()).problems, []);
});

// The files of ContractMgr2 beside TABS's: neither read, nor listed, nor reported; writing leaves them as they are.
// @relation(LNK-0002, scope=function)
test('load and save: a data folder of ContractMgr2: its other files are ignored', async () => {
  const others = { 'suppliers.toml': 'not TOML', 'suppliers (1).toml': 'x', 'scopes.toml': 'schema = 9\n', 'contracts/1.toml': 'x', 'tenders/A 1.toml': 'x', 'images/1.png': 'x' };
  const storage = unreadable(folder(others), Object.keys(others)); // reading one would fail
  const repo = new Repo(storage), m = await repo.load();
  assert.deepEqual(m.problems, []);
  assert.deepEqual([...repo.files.keys()].sort(), ['people.toml', 'tasks/tasks.toml']);
  await repo.save([{ kind: 'task', id: 'n1', data: { title: 'First' } }]);
  assert.deepEqual(await repo.refresh(), { changed: [], added: [], removed: [] });
  assert.deepEqual(storage.reads.filter(([p]) => p in others), []);
  for (const p of Object.keys(others)) assert.equal(storage.files[p].text, others[p]);
});

test('save: writes, gives the new model and leaves the old one as it was', async () => {
  const repo = new Repo(folder());
  const before = await repo.load();
  const after = await repo.save([list(repo, 'Acme Lda')]);
  assert.equal(before.list.get('1').name, 'Acme');
  assert.equal(after.list.get('1').name, 'Acme Lda');
  assert.equal(repo.model, after);
  assert.equal(repo.storage.files['tasks/tasks.toml'].text, io.serialize('lists', { lists: [{ id: '1', name: 'Acme Lda' }] }));
  assert.equal(await repo.save([]), after); // nothing to write
  // a new file, then removed
  await repo.save([{ kind: 'task', id: 'n1', data: { title: 'X' } }]);
  assert.equal(repo.model.task.get('n1').title, 'X');
  await repo.save([{ kind: 'task', id: 'n1', remove: true }]);
  assert.equal(repo.model.task.has('n1'), false);
  assert.equal(repo.storage.files['tasks/items/n1.toml'], undefined);
});

test('save: a file changed outside since it was read is a conflict and nothing is written; force overwrites', async () => {
  const one = 'tasks/items/1.toml', storage = folder({ [one]: 'schema = 1\ntitle = "One"\n' });
  const repo = new Repo(storage);
  await repo.load();
  await storage.write(one, 'schema = 1\ntitle = "Other"\n');
  const people = storage.files['people.toml'].text;
  const change = [{ kind: 'people', data: { titles: [], people: [{ id: '1', ref: 'CSB' }] } }, { kind: 'task', id: '1', data: { title: 'Mine' } }];
  await assert.rejects(repo.save(change), (e) => e instanceof RepoError && e.code === 'conflict' && e.overwrite === true && e.paths.join() === one &&
    e.message === 'tasks/items/1.toml was changed outside the application since it was read. Reload to see the change, or overwrite it.');
  assert.equal(storage.files['people.toml'].text, people); // the first file was not written either
  assert.match(storage.files[one].text, /Other/);
  assert.equal(repo.model.task.get('1').title, 'One');
  await repo.save(change, { force: true });
  assert.equal(repo.model.task.get('1').title, 'Mine');
  assert.equal(repo.model.person.get('1').ref, 'CSB');
});

// Gate B: written over whole, settings.toml would lose a contract number ContractMgr2 gave meanwhile, and the lists a
// list another person added, with the tasks in it
// @relation(STO-0044, scope=function)
test('save: a file of many records changed outside is never written over whole: only reloading is offered', async () => {
  const theirs = { 'tasks/tasks.toml': LISTS + '\n[[lists]]\nid = "2"\nname = "Added elsewhere"\n', 'people.toml': PEOPLE + '# a note\n',
    'settings.toml': 'schema = 1\n\n[counters]\n2026 = 8\n' };
  const mine = { 'tasks/tasks.toml': list(null, 'Mine'), 'people.toml': { kind: 'people', data: { titles: [], people: [] } }, 'settings.toml': { kind: 'settings', data: { organisation: 'Mine' } } };
  for (const path of Object.keys(theirs)) for (const known of [true, false]) {
    const storage = folder({ 'settings.toml': 'schema = 1\n\n[counters]\n2026 = 7\n', 'tasks/items/1.toml': 'schema = 1\ntitle = "One"\n' });
    if (!known) delete storage.files[path]; // created outside, never read here
    const repo = new Repo(storage);
    await repo.load();
    await storage.write(path, theirs[path]);
    for (const force of [false, true]) {
      await assert.rejects(repo.save([{ kind: 'task', id: '1', data: { title: 'Mine' } }, mine[path]], { force }), (e) => e.code === 'conflict' && e.overwrite === false && e.paths.join() === path &&
        e.message === path + ' was changed outside the application since it was read. It holds many records, so it is not written over: reload to see the change, then make yours again.', path + ' ' + force);
    }
    assert.equal(storage.files[path].text, theirs[path]);
    assert.match(storage.files['tasks/items/1.toml'].text, /One/, 'nor the task saved with it');
    await repo.refresh();
    await repo.save([mine[path]]);
  }
  // deleted outside, it holds nothing to lose: written again when asked
  const storage = folder(), repo = new Repo(storage);
  await repo.load();
  await storage.remove('tasks/tasks.toml');
  await assert.rejects(repo.save([list(null, 'Mine')]), (e) => e.code === 'conflict' && e.overwrite === true && /deleted outside/.test(e.message));
  await repo.save([list(null, 'Mine')], { force: true });
  assert.equal(repo.model.list.get('1').name, 'Mine');
});

test('save: a conflict for a file created or removed outside; none for one only touched; one made too large is not written over', async () => {
  const storage = folder();
  const repo = new Repo(storage);
  await repo.load();
  await storage.write('settings.toml', 'schema = 1\n'); // absent when read, there now
  await assert.rejects(repo.save([{ kind: 'settings', data: { organisation: '' } }]), (e) => e.code === 'conflict');
  await storage.remove('people.toml'); // there when read, gone now
  await assert.rejects(repo.save([{ kind: 'people', data: { titles: [], people: [] } }]), (e) => e.code === 'conflict');
  await storage.write('tasks/tasks.toml', LISTS); // the same text, a new time: not a change
  await repo.save([list(repo, 'Touched')]);
  assert.equal(repo.model.list.get('1').name, 'Touched');
  await storage.write('tasks/tasks.toml', 'x'.repeat(io.MAX_FILE + 1));
  await assert.rejects(repo.save([list(repo, 'Big')]), (e) => e.code === 'blocked' && e.changed === true && /larger than 5 MB/.test(e.message)); // STO-0043
  await storage.write('tasks/tasks.toml', LISTS);
  await repo.refresh();
  const two = [list(repo, 'A'), list(repo, 'B')];
  await assert.rejects(repo.save(two), (e) => e.code === 'twice');
});

test('save: a file with an error is not written; nor is anything in a read-only folder', async () => {
  const storage = folder({ 'settings.toml': 'schema = 1\norganisation = "cPub"\nunknown = 1\n' });
  const repo = new Repo(storage);
  await repo.load();
  await assert.rejects(repo.save([{ kind: 'settings', data: { organisation: '' } }]),
    (e) => e.code === 'blocked' && /settings\.toml has a problem that must be fixed before the application writes it: unknown is not a field of this file\./.test(e.message));
  const ro = new Repo(new FileListStorage([{ webkitRelativePath: 'd/tasks/tasks.toml', size: LISTS.length, lastModified: 1, arrayBuffer: async () => new TextEncoder().encode(LISTS).buffer }]));
  assert.equal(ro.readOnly, true);
  assert.equal((await ro.load()).list.get('1').name, 'Acme');
  await assert.rejects(ro.save([list(ro, 'x')]), (e) => e.code === 'read-only' && e.message === 'The folder is open for reading only.');
  // a value that would write TOML of its own is refused before anything is written
  await assert.rejects(repo.save([list(repo, 'ok'), { kind: 'people', data: { titles: [], people: [{ id: '1', ref: 'X', title: 'a" = 1' }] } }]), /is not an id/);
  assert.match(storage.files['tasks/tasks.toml'].text, /Acme/);
});

test('save: when the second write fails the first is kept, the model says so and the error names both', async () => {
  const storage = failing(folder(), 2);
  const repo = new Repo(storage);
  await repo.load();
  const change = [list(repo, 'First'), { kind: 'people', data: { titles: [], people: [{ id: '1', ref: 'SECOND' }] } }];
  await assert.rejects(repo.save(change), (e) => e.code === 'partial' && e.paths.join() === 'tasks/tasks.toml' && e.failed === 'people.toml' &&
    /tasks\/tasks\.toml saved, but people\.toml could not be saved: disk full/.test(e.message));
  assert.equal(repo.model.list.get('1').name, 'First');
  assert.equal(repo.model.person.get('1').ref, 'CSA');
  // the next save does not see its own write as a conflict
  storage.write = MemoryStorage.prototype.write.bind(storage);
  await repo.save([list(repo, 'Again')]);
  assert.equal(repo.model.list.get('1').name, 'Again');
  // the first write failing changes nothing
  const first = new Repo(failing(folder(), 1));
  await first.load();
  await assert.rejects(first.save([list(first, 'x')]), (e) => e.code === 'write' && e.paths.length === 0 && /^tasks\/tasks\.toml could not be saved/.test(e.message));
  assert.equal(first.model.list.get('1').name, 'Acme');
});

test('refresh: reads again what changed, was added or removed outside; a file only touched is not a change', async () => {
  const storage = folder({ 'settings.toml': 'schema = 1\n' });
  const repo = new Repo(storage);
  await repo.load();
  assert.deepEqual(await repo.refresh(), { changed: [], added: [], removed: [] });
  const model = repo.model;
  await storage.write('tasks/tasks.toml', LISTS.replace('Acme', 'Changed'));
  await storage.write('people.toml', PEOPLE); // touched
  await storage.write('tasks/items/7.toml', 'schema = 1\ntitle = "7/2026"\n');
  await storage.remove('settings.toml');
  storage.files['tasks/items/x'] = { text: '', lastModified: 1 }; // not ours: reported
  const r = await repo.refresh();
  assert.deepEqual(r, { changed: ['tasks/tasks.toml'], added: ['tasks/items/7.toml', 'tasks/items/x'], removed: ['settings.toml'] });
  assert.equal(repo.model.list.get('1').name, 'Changed');
  assert.equal(repo.model.task.get('7').title, '7/2026');
  assert.notEqual(repo.model, model);
  assert.ok(repo.model.problems.some((p) => p.file === 'tasks/items/x'));
  // after a refresh the new text is the known one: saving is no conflict
  await repo.save([list(repo, 'After')]);
  assert.deepEqual(await repo.refresh(), { changed: [], added: [], removed: [] });
});

test('new ids and moments come from the clock and the random source given', async () => {
  const repo = new Repo(folder(), { now: () => Date.UTC(2026, 0, 2, 9, 0, 0, 500), random: (n) => new Uint8Array(n) });
  assert.equal(repo.instant(), '2026-01-02T09:00:00Z');
  assert.match(repo.newId(), /^n[0-9a-z]{9}aaaaa$/);
  assert.match(new Repo(folder()).newId(), /^n[0-9a-z]{14}$/);
});

// Security review of M4a, finding 1: two actions at the same time (a double click) must not lose one of them.
test('save: two saves built from the same model: the second is refused as stale and writes nothing', async () => {
  const repo = new Repo(new MemoryStorage({}));
  await repo.load();
  const one = repo.save([{ kind: 'lists', data: { lists: [{ id: '1', name: 'One' }] } }]);
  const two = repo.save([{ kind: 'lists', data: { lists: [{ id: '2', name: 'Two' }] } }]);
  await one;
  await assert.rejects(two, (e) => e.code === 'stale' && /nothing was written/.test(e.message));
  assert.deepEqual(repo.model.lists.map((s) => s.name), ['One']);
  assert.match(repo.storage.files['tasks/tasks.toml'].text, /One/);
  assert.doesNotMatch(repo.storage.files['tasks/tasks.toml'].text, /Two/);
  // built from the model after the first, it goes
  await repo.save([{ kind: 'lists', data: { lists: repo.model.lists.concat([{ id: '2', name: 'Two' }]) } }]);
  assert.deepEqual(repo.model.lists.map((s) => s.name), ['One', 'Two']);
});

test('save and refresh at the same time run one after the other: no false conflict afterwards', async () => {
  const storage = new MemoryStorage({ 'tasks/tasks.toml': 'schema = 1\n' });
  const repo = new Repo(storage);
  await repo.load();
  const write = storage.write.bind(storage);
  storage.write = async (p, t) => { await new Promise((r) => setTimeout(r, 5)); return write(p, t); };
  const saved = repo.save([{ kind: 'lists', data: { lists: [{ id: '1', name: 'One' }] } }]);
  const refreshed = repo.refresh();
  await Promise.all([saved, refreshed]);
  await repo.save([{ kind: 'lists', data: { lists: repo.model.lists.concat([{ id: '2', name: 'Two' }]) } }]);
  assert.deepEqual(repo.model.lists.map((s) => s.name), ['One', 'Two']);
});

/* ---------- Gate B ---------- */

// A storage that fails reading `path` (any read, or only the text: `only` 'text') while `on()` says so.
function unreadable(storage, paths, on = () => true, only = 'any') {
  const read = storage.read.bind(storage);
  storage.reads = [];
  storage.read = async (p, max) => {
    storage.reads.push([p, max]);
    if (paths.includes(p) && on() && (only === 'any' || max !== 0)) {
      const e = new Error('The requested file could not be read');
      e.name = 'NotReadableError';
      throw e;
    }
    return read(p, max);
  };
  return storage;
}
const snapshot = (repo) => ({
  files: [...repo.files].map(([p, f]) => [p, f.text, f.size, f.lastModified]),
  problems: repo.folderProblems, model: repo.model, map: repo.files,
});
const errorsOf = (m, path) => m.problems.filter((p) => p.file === path && p.level === 'error').map((p) => p.message);
// the folder of these tests: first, middle and last of the files read are tasks/items/1.toml, tasks/tasks.toml, settings.toml
const B_FOLDER = () => folder({ 'tasks/items/1.toml': 'schema = 1\ntitle = "1/2026"\n', 'tasks/items/2.toml': 'schema = 1\ntitle = "2/2026"\n',
  'settings.toml': 'schema = 1\norganisation = "cPub"\n' });
const OUTSIDE = { 'tasks/items/1.toml': 'schema = 1\ntitle = "1/2026"\nnotes = "outside"\n', 'tasks/tasks.toml': LISTS.replace('Acme', 'Outside'),
  'settings.toml': 'schema = 1\norganisation = "outside"\n' };
const writeOf = (path) => (path === 'tasks/tasks.toml' ? list(null, 'Mine')
  : path === 'settings.toml' ? { kind: 'settings', data: { organisation: 'mine' } }
    : { kind: 'task', id: '1', data: { title: 'mine' } });

// Gate B A: a refresh or a load that fails half way changes nothing at all, so the next save still sees the change.
// @relation(STO-0024, scope=function)
test('refresh: a failure half way (first, middle, last file) changes nothing; the next save is a conflict, the next refresh sees it', async () => {
  for (const failing of ['tasks/items/1.toml', 'tasks/tasks.toml', 'settings.toml']) {
    const storage = B_FOLDER();
    const repo = new Repo(storage);
    await repo.load();
    for (const [p, t] of Object.entries(OUTSIDE)) await storage.write(p, t);
    const before = snapshot(repo);
    const parse = io.parseFile;
    io.parseFile = (p, t) => { if (p === failing) throw new Error('boom'); return parse(p, t); };
    try { await assert.rejects(repo.refresh(), /boom/); } finally { io.parseFile = parse; }
    assert.deepEqual(snapshot(repo).files, before.files, failing);
    assert.equal(repo.files, before.map);
    assert.equal(repo.folderProblems, before.problems);
    assert.equal(repo.model, before.model);
    // the change outside is not lost: saving over it is a conflict
    await assert.rejects(repo.save([writeOf(failing)]), (e) => e.code === 'conflict' && e.paths.join() === failing, failing);
    assert.equal(storage.files[failing].text, OUTSIDE[failing]);
    assert.deepEqual(await repo.refresh(), { changed: Object.keys(OUTSIDE).sort(), added: [], removed: [] }, failing);
    assert.equal(repo.model.list.get('1').name, 'Outside');
  }
});

// @relation(STO-0024, scope=function)
test('load: a load that fails changes nothing; a list that fails rejects load and refresh, and changes nothing', async () => {
  const storage = B_FOLDER();
  const repo = new Repo(storage);
  await repo.load();
  await storage.write('tasks/tasks.toml', OUTSIDE['tasks/tasks.toml']);
  const before = snapshot(repo);
  const build = M.build;
  M.build = () => { throw new Error('boom'); };
  try { await assert.rejects(repo.load(), /boom/); } finally { M.build = build; }
  assert.deepEqual(snapshot(repo).files, before.files);
  assert.equal(repo.model, before.model);
  const listed = storage.list.bind(storage);
  storage.list = async (d) => { if (d === 'tasks/items') throw new Error('The folder could not be listed'); return listed(d); };
  await assert.rejects(repo.refresh(), /could not be listed/);
  await assert.rejects(repo.load(), /could not be listed/);
  assert.deepEqual(snapshot(repo).files, before.files);
  assert.equal(repo.model, before.model);
  assert.equal(repo.folderProblems, before.problems);
  storage.list = listed;
  await assert.rejects(repo.save([list(repo, 'Mine')]), (e) => e.code === 'conflict');
});

// Gate B B: one file the storage can't read (a sync client or an antivirus holds it) doesn't stop the folder opening.
// @relation(STO-0025, scope=function)
test('load: a file that cannot be read (first, middle, last) is reported, blocked and unread; the rest of the folder is read', async () => {
  for (const failing of ['tasks/items/1.toml', 'tasks/tasks.toml', 'settings.toml']) {
    const repo = new Repo(unreadable(B_FOLDER(), [failing]));
    const m = await repo.load();
    assert.deepEqual(errorsOf(m, failing), ['could not be read (The requested file could not be read): another program, such as a synchronisation client, may be using it. It is read again when the window gets the focus'], failing);
    assert.ok(m.blocked.has(failing));
    assert.ok(m.unread.has(failing));
    assert.equal(m.problems.filter((p) => p.level === 'error').length, 1, failing);
    assert.equal(m.task.has('2'), true);
    assert.equal(m.person.get('1').ref, 'CSA');
    assert.equal(m.task.has('1'), failing !== 'tasks/items/1.toml');
    assert.equal(m.list.has('1'), failing !== 'tasks/tasks.toml');
    assert.equal(repo.files.get(failing).text, null);
    await assert.rejects(repo.save([writeOf(failing)]), (e) => e.code === 'blocked' && /could not be read/.test(e.message), failing);
  }
  // every file failing, and an empty folder
  const all = new Repo(unreadable(B_FOLDER(), ['tasks/items/1.toml', 'tasks/items/2.toml', 'people.toml', 'tasks/tasks.toml', 'settings.toml']));
  assert.equal((await all.load()).unread.size, 5);
  assert.deepEqual((await new Repo(unreadable(new MemoryStorage(), ['x'])).load()).problems, []);
});

// @relation(STO-0025, scope=function)
test('refresh: a file that could not be read is read again though its time and size are the same; then it is a change', async () => {
  let fail = true;
  const storage = unreadable(B_FOLDER(), ['tasks/tasks.toml'], () => fail);
  const repo = new Repo(storage);
  await repo.load();
  assert.equal(repo.model.list.size, 0);
  assert.deepEqual(await repo.refresh(), { changed: [], added: [], removed: [] }); // failed again, for the same reason: no change
  assert.ok(storage.reads.filter(([p]) => p === 'tasks/tasks.toml').length >= 2); // but it was tried
  assert.ok(repo.model.blocked.has('tasks/tasks.toml'));
  fail = false;
  storage.reads = [];
  assert.deepEqual(await repo.refresh(), { changed: ['tasks/tasks.toml'], added: [], removed: [] });
  assert.ok(storage.reads.some(([p, max]) => p === 'tasks/tasks.toml' && max === io.MAX_FILE));
  assert.equal(repo.model.list.get('1').name, 'Acme');
  assert.equal(repo.model.blocked.has('tasks/tasks.toml'), false);
  assert.equal(repo.model.unread.has('tasks/tasks.toml'), false);
  assert.deepEqual(await repo.refresh(), { changed: [], added: [], removed: [] });
  await repo.save([list(repo, 'Mine')]);
  assert.equal(repo.model.list.get('1').name, 'Mine');
});

// @relation(STO-0025, scope=function)
test('refresh: a known file whose read now fails is not kept as current; the change outside is not overwritten', async () => {
  for (const only of ['any', 'text']) { // the size and time can't be had either, or only the text can't be read
    let fail = false;
    const storage = unreadable(B_FOLDER(), ['tasks/tasks.toml'], () => fail, only);
    const repo = new Repo(storage);
    await repo.load();
    await storage.write('tasks/tasks.toml', OUTSIDE['tasks/tasks.toml']);
    fail = true;
    const r = await repo.refresh();
    assert.deepEqual(r, { changed: ['tasks/tasks.toml'], added: [], removed: [] }, only);
    assert.equal(repo.model.list.size, 0, only);
    assert.ok(repo.model.blocked.has('tasks/tasks.toml') && repo.model.unread.has('tasks/tasks.toml'));
    assert.equal(repo.files.get('tasks/tasks.toml').text, null);
    await assert.rejects(repo.save([list(repo, 'Mine')]), (e) => e.code === 'blocked');
    fail = false;
    assert.deepEqual(await repo.refresh(), { changed: ['tasks/tasks.toml'], added: [], removed: [] });
    assert.equal(repo.model.list.get('1').name, 'Outside');
    await repo.save([list(repo, 'Mine')]);
    assert.equal(repo.model.list.get('1').name, 'Mine');
  }
  // the reproduction of the review: one other file unreadable while a change arrives; then a save of the changed file
  let fail = true;
  const storage = unreadable(B_FOLDER(), ['people.toml'], () => fail);
  const repo = new Repo(storage);
  fail = false;
  await repo.load();
  await storage.write('tasks/tasks.toml', OUTSIDE['tasks/tasks.toml']);
  storage.files['people.toml'].lastModified++;
  fail = true;
  await repo.refresh();
  fail = false;
  assert.equal(repo.model.list.get('1').name, 'Outside');
  await repo.refresh();
  assert.equal(repo.model.person.get('1').ref, 'CSA');
  assert.match(storage.files['tasks/tasks.toml'].text, /Outside/);
});

// Gate B C: the application never writes a file it would then refuse to read.
// @relation(STO-0026, scope=function)
test('save: a file over 5 MB in UTF-8 bytes is refused before anything is written; exactly 5 MB is written', async () => {
  // notes that make tasks/items/1.toml exactly `bytes` long, with `fill` (1, 2 or 4 bytes) and ASCII for the rest
  const overhead = Buffer.byteLength(io.serialize('task', { title: 'X', notes: 'a' })) - 1;
  const notes = (bytes, fill) => {
    const size = Buffer.byteLength(fill), n = Math.floor((bytes - overhead) / size);
    return fill.repeat(n) + 'a'.repeat(bytes - overhead - n * size);
  };
  for (const fill of ['a', 'é', '😀']) {
    const storage = B_FOLDER();
    const repo = new Repo(storage);
    await repo.load();
    const before = storage.files['tasks/items/1.toml'].text;
    const over = [list(repo, 'First'), { kind: 'task', id: '1', data: { title: 'X', notes: notes(io.MAX_FILE + 1, fill) } }];
    assert.equal(Buffer.byteLength(io.serialize('task', over[1].data)), io.MAX_FILE + 1);
    await assert.rejects(repo.save(over), (e) => e instanceof RepoError && e.code === 'too-large' && e.paths.join() === 'tasks/items/1.toml' &&
      e.message === 'tasks/items/1.toml would be larger than 5 MB, the most a file of the data folder can hold, so nothing was saved. Make the notes of this task shorter, or delete lines of its checklist that are no longer needed.', fill);
    assert.match(storage.files['tasks/tasks.toml'].text, /Acme/); // the first file of the action was not written either
    assert.equal(storage.files['tasks/items/1.toml'].text, before);
    assert.equal(repo.model.list.get('1').name, 'Acme');
    const exact = { kind: 'task', id: '1', data: { title: 'X', notes: notes(io.MAX_FILE, fill) } };
    assert.equal(Buffer.byteLength(io.serialize('task', exact.data)), io.MAX_FILE);
    await repo.save([exact]);
    assert.equal(repo.model.task.get('1').notes.length, exact.data.notes.length, fill);
    assert.deepEqual(repo.model.problems.filter((p) => p.level === 'error'), []);
    assert.deepEqual(await new Repo(storage).load().then((m) => m.task.has('1')), true); // read back by a new load
  }
  // fewer characters than the limit, more bytes
  const repo = new Repo(B_FOLDER());
  await repo.load();
  const accented = 'é'.repeat(io.MAX_FILE / 2 + 1);
  assert.ok(accented.length < io.MAX_FILE);
  await assert.rejects(repo.save([{ kind: 'task', id: '1', data: { title: 'X', notes: accented } }]), (e) => e.code === 'too-large');
});

// Gate B D: the conflict check and the writes of a save are one step for every tab of the browser.
function mutex() {
  let tail = Promise.resolve();
  const lock = (fn) => {
    const run = tail.then(() => fn());
    tail = run.then(() => {}, () => {});
    return run;
  };
  return lock;
}
function slow(storage) { // reads and writes take a moment, as on a disk, so that two saves interleave
  const read = storage.read.bind(storage), write = storage.write.bind(storage);
  storage.read = async (p, m) => { await new Promise((r) => setTimeout(r, 2)); return read(p, m); };
  storage.write = async (p, t) => { await new Promise((r) => setTimeout(r, 2)); return write(p, t); };
  return storage;
}
const within = (promise, ms = 1000) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error('still waiting for the lock')), ms))]);

// @relation(STO-0027, scope=function)
test('save: two tabs save the same file at the same instant: the first is written, the second is a conflict', async () => {
  const storage = slow(folder());
  const lock = mutex();
  const a = new Repo(storage, { lock }), b = new Repo(storage, { lock });
  await a.load();
  await b.load();
  const r = await Promise.allSettled([a.save([list(a, 'From tab A')]), b.save([list(b, 'From tab B')])]);
  assert.equal(r[0].status, 'fulfilled');
  assert.equal(r[1].status, 'rejected');
  assert.equal(r[1].reason.code, 'conflict');
  assert.match(storage.files['tasks/tasks.toml'].text, /From tab A/);
  // tab B reloads and saves
  await b.refresh();
  await b.save([list(b, 'From tab B')]);
  assert.match(storage.files['tasks/tasks.toml'].text, /From tab B/);
});

// @relation(STO-0027, scope=function)
test('save: a lock that fails writes nothing and says so; a save that fails inside the lock releases it', async () => {
  const storage = folder();
  const refused = new Repo(storage, { lock: () => Promise.reject(new Error('The lock was refused')) });
  await refused.load();
  await assert.rejects(refused.save([list(refused, 'x')]), (e) => e instanceof RepoError && e.code === 'lock' && e.paths.length === 0 &&
    e.message === 'The other tabs of this folder could not be held back while saving, so nothing was written: The lock was refused. Try again.');
  assert.match(storage.files['tasks/tasks.toml'].text, /Acme/);
  assert.equal(refused.model.list.get('1').name, 'Acme');
  await refused.refresh(); // the queue goes on
  const throwing = new Repo(storage, { lock: () => { throw new Error('No locks here'); } });
  await throwing.load();
  await assert.rejects(throwing.save([list(throwing, 'x')]), (e) => e.code === 'lock');
  // a write that fails inside the lock: reported as before, and the lock is free for the next save of another tab
  const lock = mutex();
  const a = new Repo(failing(folder(), 1), { lock });
  await a.load();
  await assert.rejects(a.save([list(a, 'x')]), (e) => e.code === 'write');
  const b = new Repo(a.storage, { lock });
  await b.load();
  a.storage.write = MemoryStorage.prototype.write.bind(a.storage);
  await within(b.save([list(b, 'After')]));
  assert.equal(b.model.list.get('1').name, 'After');
  // a conflict inside the lock releases it too
  await assert.rejects(within(a.save([list(a, 'Late')])), (e) => e.code === 'conflict');
  await within(b.save([list(b, 'Again')]));
});

// @relation(STO-0027, scope=function)
test('save: by default the lock is the browser\'s, by a fixed name; without one the save runs directly', async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const names = [];
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: { request: (name, fn) => { names.push(name); return fn(); } } } });
    const repo = new Repo(folder());
    await repo.load();
    await repo.refresh();
    assert.deepEqual(names, []); // reading takes no lock
    await repo.save([list(repo, 'Locked')]);
    assert.deepEqual(names, ['tabs-save']);
    assert.equal(repo.model.list.get('1').name, 'Locked');
    for (const value of [undefined, {}, { locks: {} }]) { // Node and browsers without the Web Locks API
      Object.defineProperty(globalThis, 'navigator', { configurable: true, value });
      const plain = new Repo(folder());
      await plain.load();
      await plain.save([list(plain, 'Direct')]);
      assert.equal(plain.model.list.get('1').name, 'Direct');
    }
  } finally {
    if (had) Object.defineProperty(globalThis, 'navigator', had); else delete globalThis.navigator;
  }
});

// @relation(STO-0028, scope=function)
test('load and refresh: a file the application does not use is not read, only its size and time; touching it is no change', async () => {
  const others = { 'tasks/items/signed.pdf': 'x'.repeat(1000000), 'tasks/items/12 (conflicted copy).toml': 'schema = 1\n', 'tasks/notes.txt': 'x', 'tasks/items/A1.toml': 'schema = 1\n' };
  const storage = unreadable(folder(others), []);
  const repo = new Repo(storage), m = await repo.load();
  for (const p of Object.keys(others)) {
    assert.deepEqual(storage.reads.filter(([x]) => x === p), [[p, 0]], p);
    assert.equal(repo.files.get(p).text, null, p);
    assert.deepEqual(m.problems.filter((x) => x.file === p), io.parseFile(p, 'schema = 1\n').problems, p);
    assert.ok(m.blocked.has(p) && m.unread.has(p), p);
  }
  storage.files['tasks/items/signed.pdf'] = { text: 'y'.repeat(2000000), lastModified: 99999 };
  storage.files['tasks/notes.txt'].lastModified++;
  storage.reads = [];
  assert.deepEqual(await repo.refresh(), { changed: [], added: [], removed: [] });
  assert.ok(storage.reads.every(([, max]) => max === 0));
  assert.equal(repo.files.get('tasks/items/signed.pdf').size, 2000000);
  await repo.save([list(repo, 'Mine')]);
  await storage.remove('tasks/items/signed.pdf');
  assert.deepEqual(await repo.refresh(), { changed: [], added: [], removed: ['tasks/items/signed.pdf'] });
});

// @relation(STO-0029, scope=function)
test('load: a copy of a file of the application is reported, not read, and does not block the real file', async () => {
  const copies = ["people (Ana's conflicted copy 2026-12-20).toml", 'settings-DESKTOP-7Q.toml', 'people.TOML.toml', 'tasks/tasks 2.toml'];
  const storage = unreadable(folder(Object.fromEntries(copies.map((p) => [p, 'schema = 1\n[[lists]]\nid = "9"\nname = "Only in the copy"\n']))), []);
  const repo = new Repo(storage), m = await repo.load();
  for (const p of copies) {
    assert.deepEqual(m.problems.filter((x) => x.file === p), io.pathFile(p).problems, p);
    assert.match(errorsOf(m, p)[0], /^looks like a copy of /);
    assert.deepEqual(storage.reads.filter(([x]) => x === p), [[p, 0]], p);
  }
  assert.equal(m.list.has('9'), false);
  await repo.save([list(repo, 'Mine')]);
  assert.equal(repo.model.list.get('1').name, 'Mine');
  await storage.write('people (1).toml', 'schema = 1\n'); // found by refresh, and its removal too
  assert.deepEqual(await repo.refresh(), { changed: [], added: ['people (1).toml'], removed: [] });
  await storage.remove('people (1).toml');
  assert.deepEqual(await repo.refresh(), { changed: [], added: [], removed: ['people (1).toml'] });
});

// Gate B: a save that would write a file merely in use says to try again, and trying again works once it is free.
// @relation(STO-0025, scope=function)
test('save: a file in use by another program is not written; the message says to try again, which works once it is free', async () => {
  for (const failing of ['tasks/tasks.toml', 'tasks/items/1.toml']) {
    let locked = true;
    const storage = unreadable(B_FOLDER(), [failing], () => locked);
    const repo = new Repo(storage);
    await repo.load();
    const before = JSON.stringify(storage.files);
    await assert.rejects(repo.save([writeOf(failing)]), (e) => e.code === 'blocked' && e.busy === true &&
      e.message === failing + ' could not be read just now, so nothing was saved: another program, such as a synchronisation client, ' +
        'may be using it. Try again in a moment.' && e.paths.join() === failing && !/must be fixed/.test(e.message), failing);
    assert.equal(JSON.stringify(storage.files), before, failing);
    // still held: the same answer; let go: the save made again from the model read meanwhile is written
    await assert.rejects(repo.save([writeOf(failing)]), (e) => e.busy === true, failing);
    locked = false;
    await assert.rejects(repo.save([writeOf(failing)]), (e) => e.busy === true, failing); // the refresh it made reads it again
    assert.ok(!repo.model.blocked.has(failing), failing);
    await repo.save([writeOf(failing)]);
    assert.match(storage.files[failing].text, /Mine|mine/);
  }
  // a file with a real problem keeps the message that says to fix it
  const repo = new Repo(folder({ 'settings.toml': 'schema = 1\norganisation = 5\n' }));
  await repo.load();
  await assert.rejects(repo.save([writeOf('settings.toml')]), (e) => e.code === 'blocked' && !e.busy && /must be fixed/.test(e.message));
});

// ---- M9: a data folder that is no longer there (STO-0037); a refresh that holds the files a save writes (STO-0039)

// @relation(STO-0037, scope=function)
test('load, refresh and save: a data folder that is gone is "gone", never an empty folder; nothing changes, nothing is written', async () => {
  const gone = folder();
  gone.gone = true;
  await assert.rejects(new Repo(gone).load(), (e) => e instanceof RepoError && e.code === 'gone' && /no longer there/.test(e.message));
  const storage = folder();
  const repo = new Repo(storage);
  await repo.load();
  const before = repo.model, files = repo.files;
  storage.gone = true;
  await assert.rejects(repo.refresh(), (e) => e.code === 'gone');
  assert.equal(repo.model, before, 'the page keeps what it read');
  assert.equal(repo.files, files);
  assert.equal(repo.model.lists.length, 1);
  // a save whose file is gone with the folder: the folder is said to be gone, not the file deleted
  const writes = [];
  const write = storage.write.bind(storage);
  storage.write = async (p, t) => { writes.push(p); return write(p, t); };
  delete storage.files['tasks/tasks.toml'];
  await assert.rejects(repo.save([list(repo, 'Mine')]), (e) => e.code === 'gone');
  await assert.rejects(repo.save([list(repo, 'Mine')], { force: true }), (e) => e.code === 'gone');
  assert.deepEqual(writes, []);
  storage.gone = false;
  storage.files['tasks/tasks.toml'] = { text: LISTS, lastModified: 1 };
  await repo.refresh();
  await repo.save([list(repo, 'Back')]);
  assert.equal(repo.model.list.get('1').name, 'Back');
});

// @relation(STO-0037, scope=function)
test('refresh and save: a folder that had files and has none at all is gone (another folder put in its place); loading it opens it empty', async () => {
  const storage = folder({ 'tasks/items/1.toml': 'schema = 1\ntitle = "A"\n' });
  const repo = new Repo(storage);
  await repo.load();
  const before = repo.model;
  for (const p of Object.keys(storage.files)) delete storage.files[p];
  await assert.rejects(repo.refresh(), (e) => e.code === 'gone' && /has no file any more/.test(e.message));
  assert.equal(repo.model, before);
  await assert.rejects(repo.save([list(repo, 'Mine')], { force: true }), (e) => e.code === 'gone');
  assert.deepEqual(Object.keys(storage.files), [], 'nothing written into the empty folder');
  // files the application does not read (what Finder or Explorer put in a new folder) leave it as empty as before
  storage.files['.DS_Store'] = { text: 'x', lastModified: 1 };
  storage.files['desktop.ini'] = { text: 'x', lastModified: 1 };
  storage.files['notes.txt'] = { text: 'x', lastModified: 1 };
  await assert.rejects(repo.refresh(), (e) => e.code === 'gone');
  await assert.rejects(repo.save([list(repo, 'Mine')], { force: true }), (e) => e.code === 'gone');
  assert.deepEqual(Object.keys(storage.files).sort(), ['.DS_Store', 'desktop.ini', 'notes.txt'], 'nothing written there');
  // one file of the application left is no longer "no file at all": a removal is a question, said as a deletion
  storage.files['settings.toml'] = { text: 'schema = 1\n', lastModified: 1 };
  await assert.rejects(repo.save([list(repo, 'Mine')]), (e) => e.code === 'conflict' &&
    /^tasks\/tasks\.toml was deleted outside the application since it was read\. Reload to see it gone, or overwrite to write it again\.$/.test(e.message));
  // an empty folder opened as such is a new, empty folder (STO-0001)
  const fresh = new Repo(new MemoryStorage());
  await fresh.load();
  await fresh.refresh();
  await fresh.save([list(fresh, 'First')]);
  assert.equal(fresh.model.lists.length, 1);
});

// A save that only creates files (the first list, a task) is not written into a folder put in the place of the
// data folder, nor into one that is gone (security review of M9).
// @relation(STO-0037, scope=function)
test('save: a save of new files only checks too that the folder is still there and not emptied', async () => {
  const storage = new MemoryStorage({ 'people.toml': PEOPLE });
  const repo = new Repo(storage);
  await repo.load();
  delete storage.files['people.toml'];
  storage.files['.DS_Store'] = { text: 'x', lastModified: 1 };
  await assert.rejects(repo.save([list(repo, 'First')]), (e) => e.code === 'gone' && /has no file any more/.test(e.message));
  assert.deepEqual(Object.keys(storage.files), ['.DS_Store']);
  storage.gone = true;
  await assert.rejects(repo.save([list(repo, 'First')]), (e) => e.code === 'gone');
  // with the folder as it was, the new file is written
  storage.gone = false;
  storage.files['people.toml'] = { text: PEOPLE, lastModified: 2 };
  await repo.refresh();
  await repo.save([list(repo, 'First')]);
  assert.ok(storage.files['tasks/tasks.toml']);
});

// F10: a file deleted outside is said so; changed and deleted together keep the old words
test('save: the question for files deleted outside says deleted; for one changed and one deleted, changed', async () => {
  const one = 'tasks/items/1.toml', storage = folder({ 'settings.toml': 'schema = 1\n', [one]: 'schema = 1\ntitle = "One"\n' });
  const repo = new Repo(storage);
  await repo.load();
  await storage.remove('tasks/tasks.toml');
  await storage.remove(one);
  const both = [list(repo, 'Mine'), { kind: 'task', id: '1', data: { title: 'Mine' } }];
  await assert.rejects(repo.save(both), (e) => e.code === 'conflict' && e.overwrite === true && /^tasks\/tasks\.toml, tasks\/items\/1\.toml were deleted outside the application since they were read\. Reload to see them gone, or overwrite to write them again\.$/.test(e.message));
  await storage.write(one, 'schema = 1\ntitle = "X"\n');
  await assert.rejects(repo.save(both), (e) => e.code === 'conflict' && /were changed outside the application since it was read\. Reload to see the change, or overwrite it\.$/.test(e.message));
});

// @relation(STO-0039, scope=function)
test('refresh({hold}): the files held keep the text last read (a save still sees their change outside); the others are read again', async () => {
  const storage = folder({ 'tasks/items/1.toml': 'schema = 1\ntitle = "A"\n' });
  const repo = new Repo(storage);
  await repo.load();
  await storage.write('tasks/items/1.toml', 'schema = 1\ntitle = "Colleague"\n');
  await storage.write('tasks/tasks.toml', LISTS.replace('Acme', 'Renamed'));
  await storage.write('tasks/items/2.toml', 'schema = 1\ntitle = "Arrived"\n');
  const out = await repo.refresh({ hold: ['tasks/items/1.toml', 'tasks/items/9.toml'] });
  assert.deepEqual(out, { changed: ['tasks/tasks.toml'], added: ['tasks/items/2.toml'], removed: [] });
  assert.equal(repo.model.list.get('1').name, 'Renamed');
  assert.equal(repo.model.task.get('1').title, 'A', 'held: as the form was drawn from it');
  const c1 = { kind: 'task', id: '1', data: { title: 'Mine' } };
  await assert.rejects(repo.save([c1]), (e) => e.code === 'conflict' && e.paths.join() === 'tasks/items/1.toml');
  // held and removed outside: still known, so the save asks; held and not known: never read, so a new file there asks
  await storage.remove('tasks/items/1.toml');
  await storage.write('tasks/items/9.toml', 'schema = 1\ntitle = "Theirs"\n');
  await repo.refresh({ hold: ['tasks/items/1.toml', 'tasks/items/9.toml'] });
  assert.ok(repo.files.has('tasks/items/1.toml'));
  assert.equal(repo.files.has('tasks/items/9.toml'), false);
  await assert.rejects(repo.save([{ kind: 'task', id: '9', data: { title: 'N' } }]), (e) => e.code === 'conflict');
  // a plain refresh then sees them
  const later = await repo.refresh();
  assert.deepEqual(later.removed, ['tasks/items/1.toml']);
  assert.deepEqual(later.added, ['tasks/items/9.toml']);
});

// STO-0014 (Gate A): read leniently, "Ação" saved in Latin-1 would become "A��o" and be written back so
// @relation(STO-0014, scope=function)
test('a file that is not UTF-8 is reported, left out and not written; saved again as UTF-8 it is read', async () => {
  const storage = folder(), latin1 = (t) => Uint8Array.from([...t].map((c) => c.charCodeAt(0)));
  const text = 'schema = 1\ntitle = "A\u00e7\u00e3o"\n', path = 'tasks/items/1.toml';
  await storage.write(path, latin1(text));
  const repo = new Repo(storage), m = await repo.load();
  assert.equal(m.tasks.length, 0);
  assert.deepEqual(m.problems.map((p) => [p.level, p.file]), [['error', path]]);
  assert.match(m.problems[0].message, /^is not UTF-8 text/);
  await assert.rejects(repo.save([{ kind: 'task', id: '1', data: { title: 'x' } }]), (e) => e.code === 'blocked' && /UTF-8/.test(e.message));
  assert.deepEqual((await repo.refresh()).changed, [], 'nothing changed: not a change at every refresh');
  await storage.write(path, text);
  assert.deepEqual((await repo.refresh()).changed, [path]);
  assert.equal(repo.model.task.get('1').title, 'A\u00e7\u00e3o');
  // it becomes Latin-1 behind an open form: a change made outside, not the same text
  await storage.write(path, latin1(text));
  await assert.rejects(repo.save([{ kind: 'task', id: '1', data: { title: 'x' } }]), (e) => e.code === 'blocked' && e.changed === true && /UTF-8/.test(e.message));
  assert.ok(storage.files[path].bytes, 'nothing was written');
});

// STO-0015 (Gate A): git on Windows can give every file CRLF line endings
// @relation(STO-0015, scope=function)
test('a file whose lines end as on Windows is read as the same record, and saving it does not count as a conflict', async () => {
  const path = 'tasks/items/1.toml', data = { title: 'x', notes: 'one\ntwo\n' };
  const storage = folder({ [path]: io.serialize('task', data).replace(/\n/g, '\r\n') });
  const repo = new Repo(storage), m = await repo.load();
  assert.deepEqual(m.problems, []);
  assert.equal(m.task.get('1').notes, 'one\ntwo\n');
  await repo.save([{ kind: 'task', id: '1', data: m.task.get('1') }]);
  assert.equal(storage.files[path].text, io.serialize('task', data));
});

// ---- Gate B: what "overwrite" may never write over

// A disk that takes "People.toml" and "people.toml" for one file (macOS, Windows): the storage finds a file by its
// name in any capitals, and lists it as it is written.
function ignoringCase(storage) {
  const real = (p) => Object.keys(storage.files).find((k) => k.toLowerCase() === p.toLowerCase()) || p;
  for (const k of ['read', 'write', 'remove']) { const f = storage[k].bind(storage); storage[k] = (p, x) => f(real(p), x); }
  return storage;
}

// @relation(STO-0043, scope=function)
test('save: a file changed outside into one that is not understood is not overwritten, asked or not; the folder is read again', async () => {
  const path = 'tasks/items/1.toml', task = 'schema = 1\ntitle = "One"\n', change = [{ kind: 'task', id: '1', data: { title: 'Mine' } }];
  const now = {
    'not UTF-8': Uint8Array.from([0x73, 0x63, 0x68, 0xe7]), 'too large': task + '#'.repeat(5 * 1024 * 1024), 'not TOML': 'title = = 1\n',
    'a newer version': 'schema = 2\ntitle = "One"\nstages = ["a"]\n', empty: '', 'partly understood': task + 'effort = 3\n'
  };
  for (const what of Object.keys(now)) for (const force of [false, true]) {
    const storage = folder({ [path]: task }), repo = new Repo(storage);
    await repo.load();
    await storage.write(path, now[what]);
    const before = JSON.stringify(storage.files[path]);
    await assert.rejects(repo.save(change, { force }), (e) => e instanceof RepoError && e.code === 'blocked' && e.changed === true && !e.busy && e.paths.join() === path &&
      /^tasks\/items\/1\.toml was changed outside the application and is no longer understood \(.+\), so nothing was saved/.test(e.message), what + ' ' + force);
    assert.equal(JSON.stringify(storage.files[path]), before, what);
    assert.ok(repo.model.blocked.has(path), what + ': the page shows the problem');
    await assert.rejects(repo.save(change, { force: true }), (e) => e.code === 'blocked', what + ': again');
    assert.equal(JSON.stringify(storage.files[path]), before, what);
  }
  // one of several: nothing is written; a file created outside, never read here, counts too
  const storage = folder({ [path]: task }), repo = new Repo(storage);
  await repo.load();
  await storage.write('settings.toml', 'schema = 2\n');
  await assert.rejects(repo.save(change.concat({ kind: 'settings', data: { organisation: 'x' } }), { force: true }), (e) => e.code === 'blocked' && e.paths.join() === 'settings.toml');
  assert.equal(storage.files[path].text, task);
  // what is understood is still overwritten when asked, and a remove follows the same rule
  const ok = folder({ [path]: task }), r = new Repo(ok);
  await r.load();
  await ok.write(path, task + 'priority = "low"\n');
  await r.save(change, { force: true });
  assert.match(ok.files[path].text, /Mine/);
  await ok.write(path, 'schema = 2\n');
  await assert.rejects(r.save([{ kind: 'task', id: '1', remove: true }], { force: true }), (e) => e.code === 'blocked' && e.changed === true);
  assert.ok(ok.files[path]);
});

// @relation(STO-0042, scope=function)
test('save: a file of the application written with other capitals is said so, and nothing is saved to its name, asked or not', async () => {
  const theirs = { 'People.toml': PEOPLE.replace('CSA', 'THEIRS'), 'SETTINGS.TOML': 'schema = 1\norganisation = "Theirs"\n', 'tasks/Tasks.toml': LISTS.replace('Acme', 'Theirs') };
  const mine = { 'People.toml': { kind: 'people', data: { titles: [], people: [{ id: '9', ref: 'MINE' }] } },
    'SETTINGS.TOML': { kind: 'settings', data: { organisation: 'Mine' } }, 'tasks/Tasks.toml': list(null, 'Mine') };
  for (const name of Object.keys(theirs)) for (const disk of ['ignores capitals', 'keeps capitals']) {
    const files = { 'tasks/items/1.toml': 'schema = 1\ntitle = "One"\n', [name]: theirs[name] };
    if (disk === 'keeps capitals') files[name.toLowerCase()] = theirs[name].replace(/T(HEIRS|heirs)/, 'Lower');
    const storage = disk === 'keeps capitals' ? new MemoryStorage(files) : ignoringCase(new MemoryStorage(files)), repo = new Repo(storage);
    const m = await repo.load(), before = JSON.stringify(storage.files);
    const said = m.problems.filter((p) => p.file === name);
    assert.deepEqual(said.map((p) => [p.level, p.message]), [['error', 'is ' + name.toLowerCase() + ' written with other capitals, so it is not read: rename it to ' + name.toLowerCase().split('/').pop()]], name);
    for (const force of [false, true]) {
      await assert.rejects(repo.save([mine[name]], { force }), (e) => e.code === 'blocked' && e.paths.join() === name &&
        e.message === name.toLowerCase() + " can't be saved: " + name + ' is the same file written with other capitals, and a disk that ignores capitals would write over it. Rename it first.', name + ' ' + disk + ' ' + force);
    }
    assert.equal(JSON.stringify(storage.files), before, name + ' ' + disk);
    await repo.save([{ kind: 'task', id: '1', data: { title: 'Another file is saved' } }]);
  }
});

// @relation(STO-0045, scope=function)
test('save({seen}): the text a form was drawn from; another text known now is a conflict that may be overwritten', async () => {
  const one = 'tasks/items/1.toml', storage = folder({ [one]: 'schema = 1\ntitle = "One"\n' }), repo = new Repo(storage);
  await repo.load();
  const seen = repo.seen('task', '1'), change = [{ kind: 'task', id: '1', data: { title: 'Mine' } }];
  assert.deepEqual([seen, repo.seen('task', '2'), repo.seen('settings'), repo.seen('lists')], [storage.files[one].text, null, null, LISTS]);
  await repo.save(change, { seen: { [one]: seen } });
  await assert.rejects(repo.save(change, { seen: { [one]: seen } }), (e) => e.code === 'conflict' && e.overwrite === true && e.paths.join() === one && /changed outside the application since it was read/.test(e.message));
  await repo.save([{ kind: 'task', id: '1', data: { title: 'Forced' } }], { seen: { [one]: seen }, force: true });
  assert.equal(repo.model.task.get('1').title, 'Forced');
  // a file that was not there when the form was drawn, and is known now; a path that is not written is not looked at
  await assert.rejects(repo.save([{ kind: 'settings', data: { organisation: 'x' } }], { seen: { 'settings.toml': 'schema = 1\n' } }), (e) => e.code === 'conflict');
  await repo.save([{ kind: 'settings', data: { organisation: 'x' } }], { seen: { 'settings.toml': null, [one]: 'other', constructor: 'x' } });
  // changed on the disk as well: the rules of the disk come first
  await storage.write('settings.toml', 'schema = 1\norganisation = "Theirs"\n');
  await assert.rejects(repo.save([{ kind: 'settings', data: { organisation: 'y' } }], { seen: { 'settings.toml': 'old' }, force: true }), (e) => e.code === 'conflict' && e.overwrite === false);
});

// @relation(STO-0042, scope=function)
test('save: a folder problem that appeared since the last reading stops a new file too', async () => {
  const storage = folder(), repo = new Repo(storage);
  await repo.load();
  storage.files['Tasks/Items/x.toml'] = { text: 'schema = 1\ntitle = "x"\n', lastModified: 1 };
  const before = Object.keys(storage.files).length;
  await assert.rejects(repo.save([{ kind: 'task', id: 'n1', data: { title: 'New' } }]), (e) => e.code === 'blocked' && e.paths.join() === 'Tasks' && /written with other capitals/.test(e.message));
  assert.equal(Object.keys(storage.files).length, before);
  assert.ok(repo.model.problems.some((p) => p.file === 'Tasks'), 'and the page shows it');
});

test('save: the refusal of a save built from an old model does not say that another change was saved', async () => {
  const storage = folder(), repo = new Repo(storage);
  await repo.load();
  const base = repo.model;
  await storage.write('tasks/tasks.toml', LISTS.replace('Acme', 'Other'));
  await repo.refresh();
  await assert.rejects(repo.save([list(repo, 'Mine')], { base }), (e) => e.code === 'stale' &&
    e.message === 'The data folder was read again or another change was saved while this one was being made, so nothing was written. Try again.');
});

// @relation(STO-0047, scope=function)
test('the text of a record can be asked of the files a view was drawn from', async () => {
  const { Repo } = require('../app/js/repo.js');
  const { MemoryStorage } = require('../app/js/storage.js');
  const repo = new Repo(new MemoryStorage({ 'tasks/tasks.toml': 'schema = 1\n', 'tasks/items/a.toml': 'schema = 1\ntitle = "A"\n' }));
  await repo.load();
  const over = new Map(repo.files), was = repo.seen('task', 'a');
  await repo.storage.write('tasks/items/a.toml', 'schema = 1\ntitle = "B"\n');
  await repo.refresh();
  assert.equal(repo.seen('task', 'a', over), was);
  assert.notEqual(repo.seen('task', 'a'), was);
});
