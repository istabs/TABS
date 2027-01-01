// The journals in the repository: written after their task, never the reason a save fails, and not read with the folder.
// @relation(TSK-0016, scope=file)
// @relation(TSK-0018, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const { Repo } = require('../app/js/repo.js');
const { FileListStorage } = require('../app/js/storage.js');
const { Workspace } = require('../app/js/workspace.js');
const io = require('../app/js/toml-io.js');
const { world, code } = require('./services.js');
const { base, board, joined } = require('./folders.js');

const T = (id) => 'tasks/items/' + id + '.toml', JP = (id) => 'tasks/journal/' + id + '.toml';
const AT = '2027-01-05T10:00:00Z';
const line = (to, from = '') => ({ at: AT, by: '1', by_name: 'CSA', field: 'title', from, to });
const entry = (id, text = id) => ({ id, at: AT, by: '1', by_name: 'CSA', text, edited_at: null, edited_by: null, edited_by_name: '' });
const old = (to) => io.serialize('journal', { entries: [], changes: [line(to)] });
// a save of the title of `id`, which notes the title the folder had and the new one
const rename = (repo, id, title, opts) => repo.save([{ kind: 'task', id, data: Object.assign({}, repo.model.task.get(id), { title }), note: (b) => (b ? [line(title, b.title)] : []) }], opts);
const noted = (w, id) => { const f = w.storage.files[JP(id)]; return f ? io.parseFile(JP(id), f.text).data.changes.map((c) => c.from + '>' + c.to) : null; };
const waiting = (repo) => [...repo.unnoted].map(([id, x]) => [id, x.lines.length, x.why]);

test('the task is written first, then its journal, with what the journal has at that moment', async () => {
  const w = await world({}, { a: '' });
  await rename(w.repo, 'a', 'One');
  assert.deepEqual([w.writes, noted(w, 'a')], [[T('a'), JP('a')], ['Task a>One']]);
  await w.outside(JP('a'), io.serialize('journal', { entries: [entry('e')], changes: [line('of a colleague')] }));
  const m = await rename(w.repo, 'a', 'Two');
  assert.deepEqual(noted(w, 'a'), ['>of a colleague', 'One>Two'], 'nothing is asked, nothing is lost');
  assert.equal((await w.repo.journal('a')).data.entries.length, 1);
  assert.deepEqual([m.problems, waiting(w.repo), w.repo.files.has(JP('a'))], [[], [], false]);
});

test('no line, no note, a new task, a task removed: the journal is neither read nor written', async () => {
  const w = await world({ [JP('a')]: 'not TOML' }, { a: '', b: '' }), read = w.storage.read, asked = [];
  w.storage.read = function (p, n) { asked.push(p); return read.call(this, p, n); };
  const data = w.repo.model.task.get('a');
  await w.repo.save([{ kind: 'task', id: 'a', data, note: () => [] }]);
  await w.repo.save([{ kind: 'task', id: 'a', data, note: () => null }]);
  await w.repo.save([{ kind: 'task', id: 'a', data }]);
  let was = 'not asked';
  await w.repo.save([{ kind: 'task', id: 'c', data: Object.assign({}, data, { id: 'c' }), note: (b) => { was = b; return []; } }]);
  await w.repo.save([{ kind: 'task', id: 'b', remove: true, note: () => { throw new Error('not for a removal'); } }]);
  assert.deepEqual([was, asked.filter((p) => /journal/.test(p)), waiting(w.repo)], [null, [], []]);
});

test('a refused save notes nothing; "Overwrite" notes what was really replaced', async () => {
  const w = await world({}, { a: '' });
  await w.outside(T('a'), 'schema = 1\ntitle = "Theirs"\n');
  await assert.rejects(rename(w.repo, 'a', 'Mine'), code('conflict'));
  assert.equal(noted(w, 'a'), null);
  await rename(w.repo, 'a', 'Mine', { force: true });
  assert.deepEqual(noted(w, 'a'), ['Theirs>Mine']);
  await w.storage.remove(T('a'));
  await rename(w.repo, 'a', 'Again', { force: true });
  assert.deepEqual(noted(w, 'a'), ['Theirs>Mine'], 'deleted elsewhere and written again: there was nothing to compare with');
});

test('a save of several tasks: each its journal; one that fails half way notes those that were saved', async () => {
  const w = await world({}, { a: '', b: '', c: '' }), of = (id) => ({ kind: 'task', id, data: Object.assign({}, w.repo.model.task.get(id), { title: 'New ' + id }), note: (b) => [line('New ' + id, b.title)] });
  await w.repo.save(['a', 'b'].map(of));
  assert.deepEqual(w.writes, [T('a'), T('b'), JP('a'), JP('b')]);
  w.storage.fail = (p) => p === T('c');
  await assert.rejects(w.repo.save([Object.assign(of('a'), { data: Object.assign({}, w.repo.model.task.get('a'), { title: 'x' }) }), of('c')]), code('partial'));
  assert.deepEqual([noted(w, 'a').length, noted(w, 'c')], [2, null]);
});

test('a journal that can\'t be written: the task is saved, the lines wait in order and are written when they can be', async () => {
  const w = await world({}, { a: '', b: '' });
  w.storage.fail = (p) => /journal/.test(p);
  await rename(w.repo, 'a', 'One');
  await rename(w.repo, 'a', 'Two');
  assert.match(w.text('a'), /"Two"/);
  assert.deepEqual(waiting(w.repo).map((x) => x.slice(0, 2)), [['a', 2]]);
  assert.match(waiting(w.repo)[0][2], /tasks\/journal\/a\.toml could not be saved: disk full/);
  assert.deepEqual((await w.repo.journal('a')).waiting.map((x) => x.to), ['One', 'Two']);
  await w.repo.refresh();
  assert.equal(waiting(w.repo).length, 1, 'still not');
  w.storage.fail = null;
  await rename(w.repo, 'b', 'Other'); // the save of another task takes them along
  assert.deepEqual([noted(w, 'a'), noted(w, 'b'), waiting(w.repo)], [['Task a>One', 'One>Two'], ['Task b>Other'], []]);
});

test('the lines that wait are written by a refresh; those of a task that is gone are dropped', async () => {
  const w = await world({}, { a: '', b: '' });
  w.storage.fail = (p) => /journal/.test(p);
  await rename(w.repo, 'a', 'One');
  await rename(w.repo, 'b', 'One');
  w.storage.fail = null;
  await w.storage.remove(T('b'));
  const model = (await w.repo.refresh(), w.repo.model);
  assert.deepEqual([noted(w, 'a'), noted(w, 'b'), waiting(w.repo)], [['Task a>One'], null, []]);
  await w.repo.refresh();
  assert.equal(w.repo.model, model, 'a journal of our own is no news');
});

test('a journal not understood, of a newer version, of another encoding, too large or in use is not written over', async () => {
  const cases = { 'not TOML': 'x', newer: 'schema = 2\n', 'a field not known': old('x') + 'mood = 1\n', 'the marks of a merge': '<<<<<<< a\n' + old('x'), 'over 5 MB': '# ' + 'x'.repeat(io.MAX_FILE) };
  for (const [what, text] of Object.entries(cases)) {
    const w = await world({ [JP('a')]: text }, { a: '' });
    await rename(w.repo, 'a', 'One');
    assert.match(w.text('a'), /"One"/, what);
    assert.equal(w.storage.files[JP('a')].text, text, what);
    assert.match(waiting(w.repo)[0][2], /^tasks\/journal\/a\.toml has a problem that must be fixed/, what);
    const j = await w.repo.journal('a');
    assert.deepEqual([j.blocked, j.problems.length > 0, j.waiting.length], [true, true, 1], what);
    await assert.rejects(w.repo.changeJournal('a', (x) => x), code('blocked'));
    await w.outside(JP('a'), old('mended'));
    await w.repo.refresh();
    assert.deepEqual([noted(w, 'a'), waiting(w.repo)], [['>mended', 'Task a>One'], []], what);
  }
  const w = await world({ [JP('a')]: old('x') }, { a: '' }), read = w.storage.read;
  w.storage.files[JP('a')] = { text: null, bytes: new Uint8Array([0xff, 0xfe, 0x41]), lastModified: 5 };
  assert.match((await w.repo.journal('a')).problems[0].message, /is not UTF-8/);
  w.storage.read = async function (p, n) { if (p === JP('a')) throw new Error('in use'); return read.call(this, p, n); };
  await rename(w.repo, 'a', 'One');
  assert.match(waiting(w.repo)[0][2], /could not be read to add to it: in use/);
  assert.match((await w.repo.journal('a')).problems[0].message, /could not be read \(in use\)/);
});

test('one that would be too large is not written, and the task is; an empty file is a journal with nothing', async () => {
  const w = await world({ [JP('a')]: io.serialize('journal', { entries: Array.from({ length: 1040 }, (_, i) => entry('e' + i, 'x'.repeat(4930))), changes: [] }), [JP('b')]: ' \n' }, { a: '', b: '' });
  const before = w.storage.files[JP('a')].text, room = io.MAX_FILE - before.length;
  assert.ok(room > 0 && room < 60000, String(room));
  await w.repo.save([{ kind: 'task', id: 'a', data: Object.assign({}, w.repo.model.task.get('a'), { title: 'One' }), note: () => Array.from({ length: 700 }, () => line('One')) }]);
  assert.match(w.text('a'), /"One"/);
  assert.match(waiting(w.repo)[0][2], /would be larger than 5 MB/);
  assert.equal(w.storage.files[JP('a')].text, before);
  await rename(w.repo, 'b', 'Two');
  assert.deepEqual(noted(w, 'b'), ['Task b>Two']);
});

test('a write that did its work and then failed: the lines tried again are not written twice; two equal ones are both kept', async () => {
  const w = await world({}, { a: '' }), write = w.storage.write;
  w.storage.write = async (p, t) => { const r = await write(p, t); if (/journal/.test(p)) throw new Error('cut after'); return r; };
  await rename(w.repo, 'a', 'One');
  assert.deepEqual([noted(w, 'a'), waiting(w.repo).map((x) => x[1])], [['Task a>One'], [1]]);
  w.storage.write = write;
  await w.repo.refresh();
  assert.deepEqual([noted(w, 'a'), waiting(w.repo)], [['Task a>One'], []]);
  await rename(w.repo, 'a', 'Two');
  assert.deepEqual([noted(w, 'a'), waiting(w.repo)], [['Task a>One', 'One>Two'], []]);
  await w.repo.save([{ kind: 'task', id: 'a', data: w.repo.model.task.get('a'), note: () => [line('Two', 'One'), line('Two', 'One')] }]);
  assert.equal(noted(w, 'a').length, 4, 'new lines are never taken for old ones');
});

test('a note that throws is kept as a reason until the next save, and holds nothing back', async () => {
  const w = await world({}, { a: '', b: '' });
  await w.repo.save([{ kind: 'task', id: 'a', data: w.repo.model.task.get('a'), note: () => { throw new Error('a defect'); } }]);
  assert.deepEqual([waiting(w.repo), w.writes], [[['a', 0, 'a defect']], [T('a')]]);
  await rename(w.repo, 'b', 'x');
  assert.deepEqual([waiting(w.repo), noted(w, 'b')], [[], ['Task b>x']]);
});

test('what a person writes: added to the journal as it is now; with nothing left the file goes', async () => {
  const w = await world({}, { a: '' });
  const add = (id) => (j) => ({ entries: j.entries.concat(entry(id)), changes: j.changes });
  assert.equal(await w.repo.changeJournal('a', add('e1')), true);
  await w.outside(JP('a'), io.serialize('journal', { entries: [entry('e1'), entry('theirs')], changes: [] }));
  await w.repo.changeJournal('a', add('e2'));
  assert.deepEqual((await w.repo.journal('a')).data.entries.map((e) => e.id), ['e1', 'e2', 'theirs']);
  assert.equal(await w.repo.changeJournal('a', () => null), false);
  await w.repo.changeJournal('a', () => ({ entries: [], changes: [] }));
  assert.deepEqual([w.storage.files[JP('a')], w.repo.journals.size], [undefined, 0]);
  const n = w.writes.length;
  await w.repo.changeJournal('a', () => ({ entries: [], changes: [] }));
  assert.equal(w.writes.length, n, 'there is none to remove');
  w.storage.fail = () => true;
  await assert.rejects(w.repo.changeJournal('a', add('e3')), (e) => e.code === 'write' && /could not be saved: disk full/.test(e.message));
  assert.deepEqual([w.repo.journals.size, waiting(w.repo)], [0, []], 'here the person is told, and nothing waits');
  await assert.rejects(w.repo.changeJournal('../a', add('e')), /Not an id/);
});

// @relation(STO-0027, scope=function)
test('two tabs, twenty lines and entries each at the same time: none is lost', async () => {
  const w = await world({}, { a: '', b: '' });
  let turn = Promise.resolve();
  const lock = (fn) => { const run = turn.then(fn); turn = run.catch(() => {}); return run; };
  const tabs = [new Repo(w.storage, { lock }), new Repo(w.storage, { lock })];
  await Promise.all(tabs.map((r) => r.load()));
  // each tab changes a task of its own, and both write in the journal of `a`
  await Promise.all(tabs.flatMap((r, i) => Array.from({ length: 20 }, (_, k) => r.changeJournal('a', (j) => ({ entries: j.entries.concat(entry('t' + i + '-' + k)), changes: j.changes.concat(line(i + '-' + k)) })))));
  const j = (await tabs[0].journal('a')).data;
  assert.deepEqual([j.entries.length, j.changes.length], [40, 40]);
});

test('the lock of the tabs that can\'t be had: an entry is refused, a line that waits goes on waiting', async () => {
  const w = await world({}, { a: '' });
  w.storage.fail = (p) => /journal/.test(p);
  await rename(w.repo, 'a', 'One');
  w.storage.fail = null;
  w.repo.lock = async () => { throw new Error('no lock'); };
  await w.repo.refresh();
  assert.equal(waiting(w.repo).length, 1);
  await assert.rejects(w.repo.changeJournal('a', (j) => j), code('lock'));
});

// @relation(STO-0028, scope=function)
test('5 000 journals: the folder opens and is read again without reading one; what their names tell is said', async () => {
  const files = {}, tasks = {};
  for (let i = 0; i < 5000; i++) { files[JP('n' + i)] = 'not even TOML'; tasks['n' + i] = ''; }
  Object.assign(files, { [JP('gone')]: old('x'), 'tasks/journal/n1 (conflicted copy).toml': 'x', 'tasks/journal/notes.txt': 'x', [T('bad')]: 'not TOML', [JP('bad')]: old('x') });
  const w = await world(files, tasks), read = w.storage.read, asked = [];
  w.storage.read = function (p, n) { asked.push(p); return read.call(this, p, n); };
  await w.repo.load();
  await w.repo.refresh();
  assert.deepEqual(asked.filter((p) => io.roleOf(p) === 'journal'), []);
  assert.deepEqual(w.repo.model.problems.map((p) => p.level + ' ' + p.file.split('/').slice(1).join('/')).sort(),
    ['error items/bad.toml', 'error journal/n1 (conflicted copy).toml', 'error journal/notes.txt', 'warning journal/gone.toml'], 'the journal of a task not understood waits for it');
  assert.equal(w.repo.journals.size, 5002);
});

test('a journal that comes or goes elsewhere: its problem comes and goes with it', async () => {
  const w = await world({}, { a: '' }), problems = async () => { await w.repo.refresh(); return w.repo.model.problems.map((p) => p.file); };
  await w.outside(JP('gone'), old('x'));
  assert.deepEqual(await problems(), [JP('gone')]);
  assert.match(w.repo.model.problems[0].message, /^is the journal of a task that is not here/);
  assert.equal(await w.repo.removeJournal('gone'), true);
  assert.deepEqual([w.repo.model.problems, await w.repo.removeJournal('gone')], [[], false]);
  await w.outside(JP('gone'), old('x'));
  await problems();
  await w.storage.remove(JP('gone'));
  assert.deepEqual(await problems(), []);
});

// @relation(STO-0042, scope=function)
test('a file named journal, or the folder in capitals: tasks are saved, their lines wait, and it is said why', async () => {
  for (const [file, why] of [['tasks/journal', /is a file, not a folder: the journals can't be kept here/], ['tasks/Journal/a.toml', /is the folder tasks\/journal written with other capitals/]]) {
    const w = await world({ [file]: 'x' }, { a: '' });
    await rename(w.repo, 'a', 'One');
    assert.match(w.text('a'), /"One"/, file);
    assert.match(waiting(w.repo)[0][2], why);
    assert.equal(w.repo.model.problems.length, 1);
  }
});

test('open for reading only: a journal is read and not written; a folder that is gone takes no new file', async () => {
  const f = (p, text) => ({ webkitRelativePath: 'data/' + p, size: text.length, lastModified: 1, arrayBuffer: async () => new TextEncoder().encode(text).buffer });
  const repo = new Repo(new FileListStorage([f(T('a'), 'schema = 1\ntitle = "a"\n'), f(JP('a'), old('x'))]));
  assert.deepEqual((await repo.load()).problems, []);
  assert.equal((await repo.journal('a')).data.changes[0].to, 'x');
  await assert.rejects(repo.changeJournal('a', (j) => j), code('read-only'));
  const w = await world({}, { a: '' });
  w.storage.files = Object.create(null);
  await assert.rejects(w.repo.changeJournal('a', () => ({ entries: [entry('e')], changes: [] })), code('gone'));
  assert.deepEqual(Object.keys(w.storage.files), []);
});

test('no journal: empty, and no problem', async () => {
  const w = await world({}, { a: '' });
  assert.deepEqual(await w.repo.journal('a'), { data: { entries: [], changes: [] }, problems: [], blocked: false, waiting: [] });
});

// @relation(SEC-0008, scope=function)
test('several folders: a journal beside its task is right; in the other folder it is said who can read it', async () => {
  const b = board(), id = Object.keys(b.files).map((p) => /^tasks\/items\/(.+)\.toml$/.exec(p)).filter(Boolean)[0][1];
  b.files[JP(id)] = { text: old('x'), lastModified: 1 };
  const ws = await joined(undefined, b), problems = () => ws.model.problems.filter((p) => /journal/.test(p.file)).map((p) => p.file + ' ' + p.message);
  assert.ok(ws instanceof Workspace);
  assert.deepEqual(problems(), []);
  ws.base.storage.files[JP(id)] = { text: old('x'), lastModified: 1 };
  await ws.refresh();
  assert.equal(problems().length, 1);
  assert.match(problems()[0], new RegExp('^tasks/journal/' + id + '\\.toml is the journal of a task that is in the restricted folder ' + b.name + ', so who can open this folder can read'));
  // the task in both folders: the copies are the problem to fix first
  ws.base.storage.files[T(id)] = { text: b.files[T(id)].text, lastModified: 1 };
  await ws.refresh();
  assert.deepEqual(problems(), []);
});

/* ---------- what the review of the journals in ContractMgr2 found here too (its Gate A) ---------- */

const add = (id) => (j) => ({ entries: j.entries.concat(entry(id)), changes: j.changes });
// a disk that ignores capitals: a file is found by its name in any capitals
const ignoringCapitals = (s) => {
  const real = (p) => Object.keys(s.files).find((k) => k.toLowerCase() === p.toLowerCase()) || p;
  for (const op of ['read', 'write', 'remove']) { const f = s[op].bind(s); s[op] = (p, x) => f(real(p), x); }
};
// the write of the task `a` is done and then fails, and its file can't be read back until the function returned is called
const lostWrite = (w) => {
  const write = w.storage.write, rd = w.storage.read;
  let down = false;
  w.storage.write = async (p, t) => { const r = await write(p, t); if (p === T('a')) { down = true; throw new Error('lost'); } return r; };
  w.storage.read = async function (p, n) { if (down && p === T('a')) throw new Error('in use'); return rd.call(this, p, n); };
  return () => { down = false; w.storage.write = write; };
};

// @relation(TSK-0023, scope=function)
test('a journal is never saved as a file: not written over, not made and not removed by a save, forced or not', async () => {
  for (const text of [old('theirs'), 'not TOML', null]) {
    const w = await world({ [JP('a')]: text }, { a: '' });
    const put = { kind: 'journal', id: 'a', data: { entries: [entry('mine')], changes: [] } };
    for (const change of [put, { kind: 'journal', id: 'a', remove: true }]) {
      for (const how of [undefined, { force: true }]) await assert.rejects(w.repo.save([change], how), code('blocked'));
      await assert.rejects(w.repo.save([{ kind: 'task', id: 'a', data: w.repo.model.task.get('a') }, change]), code('blocked'));
    }
    assert.deepEqual([(w.storage.files[JP('a')] || {}).text, w.writes], [text === null ? undefined : text, []]);
  }
});

// @relation(TSK-0023, scope=function)
test('removeJournal asks the folder: a task that is back keeps its journal, and one that can\'t be asked for too', async () => {
  const w = await world({}, { a: '' });
  await rename(w.repo, 'a', 'One');
  const text = w.text('a');
  await w.repo.save([{ kind: 'task', id: 'a', remove: true }]);
  await w.outside(T('a'), text); // brought back by a synchronisation, not read yet
  await assert.rejects(w.repo.removeJournal('a'), code('folder'));
  await w.storage.remove(T('a'));
  const rd = w.storage.read;
  w.storage.read = async function (p, n) { if (p === T('a')) throw new Error('in use'); return rd.call(this, p, n); };
  await assert.rejects(w.repo.removeJournal('a'), (e) => e.code === 'write' && /could not be read to check it.*in use/.test(e.message));
  assert.deepEqual(noted(w, 'a'), ['Task a>One']);
  w.storage.read = rd;
  assert.equal(await w.repo.removeJournal('a'), true);
});

// @relation(STO-0042, scope=function)
test('a journal whose name another file has in other capitals is not written nor removed', async () => {
  const theirs = old('theirs');
  const w = await world({ 'tasks/journal/A.toml': theirs }, { a: '', b: '' });
  ignoringCapitals(w.storage);
  await rename(w.repo, 'a', 'One');
  assert.match(w.text('a'), /"One"/, 'the task is saved');
  assert.match(waiting(w.repo)[0][2], /tasks\/journal\/A\.toml is the same file written with other capitals/);
  await assert.rejects(w.repo.changeJournal('a', add('e')), code('blocked'));
  await w.repo.save([{ kind: 'task', id: 'a', remove: true }]);
  await assert.rejects(w.repo.removeJournal('a'), code('blocked'));
  assert.equal(w.storage.files['tasks/journal/A.toml'].text, theirs);
  await rename(w.repo, 'b', 'Other');
  assert.deepEqual(noted(w, 'b'), ['Task b>Other']);
});

// @relation(TSK-0018, scope=function)
test('a note that throws when a lost write is settled: its reason is kept, by a reading and by the next save', async () => {
  for (const by of ['reading', 'save']) {
    const w = await world({}, { a: '' }), back = lostWrite(w);
    const put = (title, extra, opts) => w.repo.save([Object.assign({ kind: 'task', id: 'a', data: Object.assign({}, w.repo.model.task.get('a'), { title }) }, extra)], opts);
    await assert.rejects(put('One', { note: () => { throw new Error('a defect'); } }), code('write'));
    back();
    if (by === 'reading') await w.repo.refresh(); else await put('Two', {}, { force: true });
    assert.deepEqual(waiting(w.repo), [['a', 0, 'a defect']], by);
    await w.repo.refresh();
    assert.deepEqual(waiting(w.repo), [['a', 0, 'a defect']], by + ', said until the next save');
    await rename(w.repo, 'a', 'Three');
    assert.equal(w.repo.unnoted.size, 0, by);
  }
});

// @relation(TSK-0018, scope=function)
test('an older reason stays to be said when the lines of a lost write are settled', async () => {
  for (const by of ['reading', 'save']) for (const older of [false, true]) {
    const w = await world({}, { a: '' }), put = (title, note, opts) => w.repo.save([{ kind: 'task', id: 'a', data: Object.assign({}, w.repo.model.task.get('a'), { title }), note }], opts);
    const good = (was, now) => [line(now.title, was.title)];
    if (older) { w.storage.fail = (p) => /journal/.test(p); await put('Zero', good); }
    w.storage.fail = (p) => /journal/.test(p);
    await put('One', () => { throw new Error('a defect'); });
    w.storage.fail = null;
    const back = lostWrite(w);
    await assert.rejects(put('Two', good), code('write'));
    back();
    if (by === 'reading') await w.repo.refresh(); else await put('Two', undefined, { force: true });
    assert.deepEqual([noted(w, 'a'), waiting(w.repo)], [(older ? ['Task a>Zero'] : []).concat('One>Two'), [['a', 0, 'a defect']]], by + (older ? ', older lines' : ''));
  }
});

// @relation(STO-0042, scope=function)
test('a move does not take a journal that the disk only gives because it ignores capitals', async () => {
  const theirs = old('theirs'), b = board({ 'tasks/journal/X.toml': theirs }), d = base();
  ignoringCapitals(b);
  const ws = await joined(d, b);
  const data = Object.assign({}, ws.model.task.get('x'), { list: null, links: [] });
  await assert.rejects(ws.move({ id: 'x', from: 'board', to: '', data, journal: 'with' }), (e) => /X\.toml is the same file written with other capitals/.test(e.message));
  assert.deepEqual([b.text('tasks/journal/X.toml'), b.writes, d.writes], [theirs, [], []]);
});
