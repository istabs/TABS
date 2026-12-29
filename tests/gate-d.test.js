// Gate D: what the review of the journals found (documentation/Gate D Review.md). Each test failed before its fix: a
// task or a whole folder held back by a journal, a line lost without a word, and a line that names nobody.
// @relation(TSK-0013, scope=file)
// @relation(TSK-0018, scope=file)
// @relation(TSK-0020, scope=file)
// @relation(STO-0050, scope=file)
// @relation(TSK-0016, scope=file)
// @relation(TSK-0017, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../app/js/services/tasks.js');
const J = require('../app/js/services/journal.js');
const DJ = require('../app/js/domain/tasks/journal.js');
const M = require('../app/js/model.js');
const io = require('../app/js/toml-io.js');
const { Repo } = require('../app/js/repo.js');
const { Workspace } = require('../app/js/workspace.js');
const { ADMIN, EDITOR, NOW, world, forcing } = require('./services.js');
const { task, T, base, board, hr, joined } = require('./folders.js');

const JP = (id) => 'tasks/journal/' + id + '.toml';
const entry = (id, more) => Object.assign({ id, at: '2027-01-01T08:00:00Z', by: '2', by_name: 'JPM', text: 'Text ' + id, edited_at: null, edited_by: null, edited_by_name: '' }, more);
const file = (entries = [], changes = []) => io.serialize('journal', { entries, changes });
const read = (s, id) => { const f = s.files[JP(id)]; if (!f) return null; const d = io.parseFile(JP(id), f.text).data; return { entries: d.entries, changes: d.changes }; };
const short = (j) => j && j.entries.map((e) => e.text).concat(j.changes.map((c) => [c.field, c.from, c.to].join('|')));
const no = (p, name, re) => assert.rejects(p, (e) => { assert.equal(e.name === 'RepoError' ? e.code : e.name, name, e.stack); if (re) assert.match(e.message, re); return true; });
const where = (ws, id) => (ws.model.task.has(id) ? M.folderOf(ws.model, 'task', id) : null);
const EMPTY = ['', ' \n', 'schema = 1\n', '# nothing yet\nschema = 1\n'];

/* ---------- a journal with nothing in it ---------- */

// The service asks only about a journal that holds something, and the workspace refused any file that was there: the
// task could not leave its folder, whatever was answered, until somebody deleted the file by hand.
test('a journal with nothing in it does not keep its task in a restricted folder: nothing is asked, and the file goes', async () => {
  for (const text of EMPTY) for (const journal of [undefined, 'without', 'with']) for (const to of ['', 'hr']) {
    const b = base(), x = board({ [JP('x')]: text }), h = hr(), ws = await joined(b, x, h), s = to ? h : b, what = JSON.stringify([text, journal, to]);
    await assert.rejects(V.move_to_folder(ws, EDITOR, 'x', to, null), (e) => { assert.deepEqual([e.name, e.move], ['Moving', { from: 'board', to }], what); return true; });
    await V.move_to_folder(ws, EDITOR, 'x', to, null, to, undefined, journal);
    assert.deepEqual([where(ws, 'x'), x.text(JP('x')), ws.model.problems], [to, undefined, []], what);
    assert.deepEqual(short(read(s, 'x')).filter((l) => /^folder/.test(l)), ['folder||'], what);
  }
});

test('the workspace by itself: nothing said of a journal that holds nothing is no refusal; of one that holds something it still is', async () => {
  for (const text of EMPTY) {
    const b = base(), x = board({ [JP('x')]: text }), ws = await joined(b, x);
    await ws.move({ id: 'x', from: 'board', to: '', data: Object.assign({}, ws.model.task.get('x'), { list: null, links: [] }) });
    assert.deepEqual([where(ws, 'x'), x.text(JP('x')), read(b, 'x')], ['', undefined, null], JSON.stringify(text));
  }
  for (const held of [file([entry('e')]), file([], [{ at: '2027-01-02T08:00:00Z', by: '1', by_name: 'CSA', field: 'title', from: 'a', to: 'b' }])]) {
    const b = base(), x = board({ [JP('x')]: held }), ws = await joined(b, x);
    await no(ws.move({ id: 'x', from: 'board', to: '', data: Object.assign({}, ws.model.task.get('x'), { list: null, links: [] }) }), 'folder', /not said whether it goes/);
    assert.deepEqual([b.writes, x.writes], [[], []]);
  }
});

// @relation(STO-0050, scope=function)
test('a copy in a restricted folder whose journal holds nothing is removed without a question, with that file', async () => {
  for (const text of EMPTY) {
    const x = board({ [T('x')]: task('X'), [JP('x')]: text }), h = hr({ [T('x')]: task('X'), [JP('x')]: text }), ws = await joined(base(), x, h);
    const own = where(ws, 'x'), copy = own === 'hr' ? 'board' : 'hr', kept = own === 'hr' ? h : x, other = own === 'hr' ? x : h;
    await V.remove_copy(ws, EDITOR, 'x', copy);
    assert.deepEqual([other.text(T('x')), other.text(JP('x')), kept.text(JP('x')), !!kept.text(T('x'))], [undefined, undefined, text, true], JSON.stringify(text));
  }
});

test('a journal that comes with something in it while the task is moved is still left where it is, and said', async () => {
  const b = base(), x = board({ [JP('x')]: 'schema = 1\n' }), ws = await joined(b, x), write = b.write, late = file([entry('late', { text: 'LATE' })]);
  b.write = async function (p, t) { const r = await write.call(this, p, t); if (p === T('x')) x.files[JP('x')] = { text: late, lastModified: 77 }; return r; };
  await no(V.move_to_folder(ws, EDITOR, 'x', '', null, ''), 'JournalLeft', /it came while/);
  assert.equal(x.text(JP('x')), late);
  assert.doesNotMatch(Object.values(b.files).map((f) => f.text).join('\n'), /LATE/);
});

/* ---------- lines that wait for a task that is gone ---------- */

// What could not be written was tried again with every save, of any task, without a look at whether its own task was
// still there: a task deleted elsewhere got a journal again, which nothing removes.
test('lines that wait are not written for a task whose file is gone, and are once it is back; a reading drops them', async () => {
  const w = await world({}, { a: '', b: '' });
  w.storage.fail = (p) => /journal/.test(p);
  await V.save_task(w.repo, EDITOR, 'a', { title: 'One' });
  w.storage.fail = null;
  const gone = w.storage.files[T('a')];
  delete w.storage.files[T('a')];
  await V.save_task(w.repo, EDITOR, 'b', { title: 'Two' });
  assert.deepEqual([w.storage.files[JP('a')], w.repo.unnoted.get('a').lines.length, short(read(w.storage, 'b'))], [undefined, 1, ['title|Task b|Two']]);
  // a file that can't be asked for is not taken for one that is there
  const rd = w.storage.read;
  w.storage.read = async function (p, n) { if (p === T('a')) throw new Error('in use'); return rd.call(this, p, n); };
  w.storage.files[T('a')] = gone;
  await V.save_task(w.repo, EDITOR, 'b', { title: 'Three' });
  assert.deepEqual([w.storage.files[JP('a')], w.repo.unnoted.get('a').lines.length], [undefined, 1]);
  w.storage.read = rd;
  await V.save_task(w.repo, EDITOR, 'b', { title: 'Four' });
  assert.deepEqual([short(read(w.storage, 'a')), w.repo.unnoted.size], [['title|Task a|One'], 0], 'it was only late');
  w.storage.fail = (p) => /journal/.test(p);
  await V.save_task(w.repo, EDITOR, 'a', { title: 'Two' });
  w.storage.fail = null;
  delete w.storage.files[T('a')];
  await w.repo.refresh();
  assert.deepEqual([w.repo.unnoted.size, short(read(w.storage, 'a'))], [0, ['title|Task a|One']]);
});

test('a task deleted while lines wait for its journal: no journal is made to be removed', async () => {
  const w = await world({}, { a: '' });
  w.storage.fail = (p) => /journal/.test(p);
  await V.save_task(w.repo, EDITOR, 'a', { title: 'One' });
  // the reading before the deletion tries them once more, and fails; the deletion itself does not try
  let tries = 0;
  w.storage.fail = (p) => /journal/.test(p) && ++tries === 1;
  const n = w.writes.length;
  await V.delete_task(w.repo, EDITOR, 'a');
  assert.equal(tries, 1);
  assert.deepEqual([w.writes.slice(n), w.repo.unnoted.size, w.repo.model.problems], [['-' + T('a')], 0, []]);
});

/* ---------- a journal that holds back more than itself ---------- */

// A write refused by the browser tells that a shared folder is only to be read. The write of a journal told it too: one
// journal held by another program, and no task of the folder could be saved until "Try again" in the settings.
test('a journal that can\'t be written or removed says nothing of its folder: the tasks there are still saved', async () => {
  for (const name of ['NoModificationAllowedError', 'NotAllowedError']) for (const act of ['entry', 'delete', 'correct']) {
    const b = base(), x = board({ [T('z')]: task('Z'), [JP('z')]: file([entry('e')]) }), ws = await joined(b, x), what = name + ' ' + act;
    x.fail = (p) => (/journal/.test(p) ? Object.assign(new Error('in use'), { name }) : null);
    if (act === 'entry') await no(J.add_entry(ws, EDITOR, 'x', 'A word'), 'write', /^Board: tasks\/journal\/x\.toml could not be saved/);
    else if (act === 'correct') await no(J.delete_entry(ws, EDITOR, 'z', 'e'), 'write', /could not be removed/);
    else await no(V.delete_task(ws, EDITOR, 'z'), 'JournalLeft');
    assert.equal(ws.folders()[0].state, 'open', what);
    await V.save_task(ws, EDITOR, 'x', { title: 'Saved all the same' });
    x.fail = null;
    await ws.refresh();
    assert.deepEqual([ws.unnoted.size, short(read(x, 'x'))], [0, ['title|X|Saved all the same']], what);
  }
  // the write of a task still tells it
  const x = board(), ws = await joined(base(), x);
  x.fail = () => Object.assign(new Error('no'), { name: 'NotAllowedError' });
  await no(V.save_task(ws, EDITOR, 'x', { title: 'No' }), 'write');
  assert.equal(ws.folders()[0].state, 'read-only');
});

// The service read the journal before anything else, with no limit and without a look at the state of the folder: the
// page stayed busy for good.
test('a task of a folder that does not answer: moving it, and reading its journal, are refused at once', async () => {
  const b = base(), x = board({ [JP('x')]: file([entry('e')]) }), ws = new Workspace(b, { limit: 30, now: () => Date.parse(NOW) });
  await ws.load(); await ws.attach({ key: 'board', name: 'Board', storage: x });
  assert.equal((await ws.journal('x')).data.entries.length, 1);
  for (const op of ['read', 'list', 'write', 'remove']) x[op] = () => new Promise(() => {});
  await ws.refresh();
  assert.deepEqual([ws.folders()[0].state, ws.model.task.has('x')], ['unavailable', true]);
  const soon = (p) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('still waiting')), 1500).unref())]);
  for (const journal of [undefined, 'with', 'without']) await no(soon(V.move_to_folder(ws, EDITOR, 'x', '', null, '', undefined, journal)), 'unavailable', /did not answer.*journal of the task can't be read/);
  await no(soon(ws.journal('x')), 'unavailable');
  await no(soon(ws.journal('x', 'board')), 'unavailable');
  assert.deepEqual((await soon(ws.journal('a'))).data, { entries: [], changes: [] }, 'that of another folder is read');
});

test('a folder that can only be read still gives its journals', async () => {
  const x = board({ [JP('x')]: file([entry('e')]) });
  x.readOnly = true;
  const ws = await joined(base(), x);
  assert.deepEqual([ws.folders()[0].state, (await ws.journal('x')).data.entries.length], ['read-only', 1]);
});

// The folder of the journals is listed for their names alone. One that could not be listed failed the whole reading:
// no new task, no deletion, and the folder could not be opened.
test('a tasks/journal that can\'t be listed is a problem of the folder, which is read and written all the same', async () => {
  const w = await world({ [JP('a')]: file([entry('e')]), [JP('gone')]: file([entry('e')]) }, { a: 'list = "1"\n', b: '' });
  assert.match(w.repo.model.problems.map((p) => p.file).join(), /journal\/gone/);
  const ls = w.storage.list.bind(w.storage), rd = w.storage.read.bind(w.storage), denied = () => Object.assign(new Error('permission denied'), { name: 'NotReadableError' });
  w.storage.list = async (d) => { if (d === 'tasks/journal') throw denied(); return ls(d); };
  w.storage.read = async (p, m) => { if (/^tasks\/journal\//.test(p)) throw denied(); return rd(p, m); };
  await w.repo.refresh();
  assert.deepEqual(w.repo.model.problems.map((p) => [p.level, p.file, p.message]), [['error', 'tasks/journal', 'could not be listed (permission denied): the journals are not read or written until it can be']]);
  await V.save_task(w.repo, ADMIN, 'a', { title: 'One' });
  assert.match(w.repo.unnoted.get('a').why, /tasks\/journal could not be listed/);
  const fresh = await V.save_task(w.repo, ADMIN, null, { title: 'New' });
  await V.save_task(w.repo, ADMIN, 'b', { list: '2' });
  await no(J.add_entry(w.repo, ADMIN, 'a', 'x'), 'blocked', /could not be listed/);
  await no(V.delete_task(w.repo, ADMIN, 'b'), 'JournalLeft', /permission denied/); // whether it had one can't be told
  const again = new Repo(w.storage);
  await again.load();
  assert.deepEqual([again.model.task.has(fresh.id), again.model.task.has('b'), again.model.problems.length], [true, false, 1]);
  w.storage.list = ls; w.storage.read = rd;
  await w.repo.refresh();
  assert.deepEqual([w.repo.model.problems.map((p) => p.file), w.repo.unnoted.size, short(read(w.storage, 'a'))], [[JP('gone')], 0, ['Text e', 'title|Task a|One']]);
  // a folder that is gone is still that, and not a problem of its journals
  const g = await world({}, { a: '' });
  g.storage.list = async (d) => { if (d === 'tasks/journal') throw Object.assign(new Error('gone'), { code: 'gone' }); return ls.call(g.storage, d); };
  await assert.rejects(g.repo.refresh(), /gone/);
});

/* ---------- lines lost without a word ---------- */

// A task that leaves the base takes its journal along, whoever moves it (TSK-0020). The lines that waited for it in
// another tab were dropped at its next reading, as those of a task that is gone.
test('lines that wait for a task of the base follow it into the restricted folder another tab moved it to', async () => {
  const b = base(), x = board(), A = await joined(b, x), B = new Workspace(b, { now: () => Date.parse('2027-01-05T10:05:00Z') });
  await B.load(); await B.attach({ key: 'board', name: 'Board', storage: x });
  b.fail = (p) => (/journal/.test(p) ? new Error('in use') : null);
  await V.save_task(A, ADMIN, 'a', { title: 'Renamed by A' });
  b.fail = null;
  await B.refresh();
  await V.save_task(B, EDITOR, 'a', { list: 'b1', move: 'board' });
  await A.refresh();
  assert.deepEqual([short(read(x, 'a')), read(b, 'a'), A.unnoted.size], [['title|A|Renamed by A', 'folder||', 'list|Work|Board'], null, 0]);
  // and wait there while its journal can't be written, with what already waited there
  const b2 = base(), x2 = board(), A2 = await joined(b2, x2), B2 = new Workspace(b2, { now: () => Date.parse('2027-01-05T10:05:00Z') });
  await B2.load(); await B2.attach({ key: 'board', name: 'Board', storage: x2 });
  b2.fail = (p) => (/journal/.test(p) ? new Error('in use') : null);
  await V.save_task(A2, ADMIN, 'a', { title: 'Renamed by A' });
  b2.fail = null;
  await B2.refresh();
  await V.save_task(B2, EDITOR, 'a', { list: 'b1', move: 'board' });
  x2.fail = (p) => (/journal/.test(p) ? new Error('in use') : null);
  const there = { at: '2027-01-05T09:00:00Z', by: '1', by_name: 'CSA', field: 'priority', from: 'none', to: 'high' };
  A2.restricted[0].repo.unnoted.set('a', { lines: [there], why: 'in use', tried: 1 }); // should some wait there already
  await A2.refresh();
  assert.deepEqual([...A2.unnoted].map(([id, u]) => [id, u.folder, u.lines.map((l) => l.to)]), [['a', 'board', ['Renamed by A', 'high']]]);
  await V.save_task(A2, ADMIN, 'a', { title: 'Again' });
  x2.fail = null;
  await A2.refresh();
  assert.deepEqual([short(read(x2, 'a')), A2.unnoted.size, b2.text(JP('a'))], [['priority|none|high', 'title|A|Renamed by A', 'title|Renamed by A|Again', 'folder||', 'list|Work|Board'], 0, undefined]);
});

test('lines that follow a task out of the base are there once, also when the journal that went already had them', async () => {
  const b = base(), x = board(), A = await joined(b, x), B = new Workspace(b, { now: () => Date.parse('2027-01-05T10:05:00Z') }), write = b.write;
  await B.load(); await B.attach({ key: 'board', name: 'Board', storage: x });
  b.write = async (p, t) => { const r = await write(p, t); if (/journal/.test(p)) throw new Error('the answer was lost'); return r; };
  await V.save_task(A, ADMIN, 'a', { title: 'Renamed by A' });
  b.write = write;
  assert.deepEqual([short(read(b, 'a')), A.unnoted.get('a').lines.length], [['title|A|Renamed by A'], 1]);
  await B.refresh();
  await V.save_task(B, EDITOR, 'a', { list: 'b1', move: 'board' });
  await A.refresh();
  assert.deepEqual([short(read(x, 'a')), A.unnoted.size], [['title|A|Renamed by A', 'folder||', 'list|Work|Board'], 0]);
});

test('in a restricted folder too, a write that could not be confirmed is looked at once the folder is read again', async () => {
  const b = base(), x = board(), ws = await joined(b, x), write = x.write, rd = x.read.bind(x);
  let down = false;
  x.write = async (p, t) => { const r = await write(p, t); if (p === T('x')) { down = true; throw new Error('the answer was lost'); } return r; };
  x.read = async (p, m) => { if (down) throw new Error('no answer'); return rd(p, m); };
  await no(V.save_task(ws, EDITOR, 'x', { title: 'Renamed' }), 'write');
  assert.equal(read(x, 'x'), null);
  down = false; x.write = write;
  await ws.refresh();
  assert.deepEqual([short(read(x, 'x')), ws.unnoted.size, b.writes, ws.model.task.get('x').title], [['title|X|Renamed'], 0, [], 'Renamed']);
});

test('lines that wait for a task of a restricted folder that another tab took out of it are written nowhere', async () => {
  for (const journal of ['with', 'without']) {
    const b = base(), x = board(), h = hr(), A = await joined(b, x, h), B = new Workspace(b, { now: () => Date.parse('2027-01-05T10:05:00Z') });
    await B.load(); await B.attach({ key: 'board', name: 'Board', storage: x }); await B.attach({ key: 'hr', name: 'HR', storage: h });
    x.fail = (p) => (/journal/.test(p) ? new Error('in use') : null);
    await V.save_task(A, ADMIN, 'x', { title: 'SECRET', links: [] });
    x.fail = null;
    await B.refresh();
    await V.move_to_folder(B, EDITOR, 'x', '', null, '', undefined, journal);
    await A.refresh(); await A.refresh();
    assert.equal(A.unnoted.size, 0, journal); // whether the journal went along is not known here
    assert.doesNotMatch(JSON.stringify([read(b, 'x'), read(h, 'x')]), /SECRET/, journal);
  }
});

// The write of a task may fail after it was done (a share that drops the answer). The save is told as failed, the next
// one finds the file "changed outside", and whatever the person then chooses the journal had no line of the change.
test('a task that was written although its write failed is noted; one that was not written is not', async () => {
  for (const answer of ['overwrite', 'reload']) {
    const w = await world({}, { a: 'status = "todo"\n', b: '' }), write = w.storage.write.bind(w.storage);
    let once = true;
    w.storage.write = async (p, t) => { const r = await write(p, t); if (p === T('a') && once) { once = false; throw new Error('the answer was lost'); } return r; };
    await no(V.save_task(w.repo, ADMIN, 'a', { title: 'Renamed', status: 'doing' }), 'write', /could not be saved: the answer was lost/);
    assert.deepEqual(short(read(w.storage, 'a')), ['title|Task a|Renamed', 'status|todo|doing'], answer);
    await no(V.save_task(w.repo, ADMIN, 'a', { title: 'Renamed', status: 'doing' }), 'conflict');
    if (answer === 'overwrite') await V.save_task(forcing(w.repo), ADMIN, 'a', { title: 'Renamed', status: 'doing' }); else await w.repo.load();
    await w.repo.refresh();
    assert.deepEqual([short(read(w.storage, 'a')), w.repo.unnoted.size], [['title|Task a|Renamed', 'status|todo|doing'], 0], 'once: ' + answer);
  }
  // not written; written by somebody else at that moment; and what can't be read back is not taken for written
  for (const how of ['before', 'other', 'unread']) {
    const w = await world({}, { a: '' }), write = w.storage.write.bind(w.storage), rd = w.storage.read.bind(w.storage);
    let failed = false;
    w.storage.write = async (p, t) => { if (p !== T('a')) return write(p, t); failed = true; if (how === 'other') await write(p, 'schema = 1\ntitle = "Theirs"\n'); throw new Error('disk full'); };
    if (how === 'unread') { w.storage.write = async (p, t) => { const r = await write(p, t); if (p === T('a')) { failed = true; throw new Error('lost'); } return r; }; w.storage.read = async (p, m) => { if (failed && p === T('a')) throw new Error('in use'); return rd(p, m); }; }
    await no(V.save_task(w.repo, ADMIN, 'a', { title: 'Renamed' }), 'write');
    assert.deepEqual([read(w.storage, 'a'), w.repo.unnoted.size, w.repo.unsure.size], [null, 0, how === 'unread' ? 1 : 0], how);
    // what could not be read back is looked at by the next reading that can, once
    await w.repo.refresh();
    assert.deepEqual([read(w.storage, 'a'), w.repo.unsure.size], [null, how === 'unread' ? 1 : 0], how + ', still not read');
    failed = false;
    if (how === 'unread' && w.storage.files[T('a')]) w.storage.files[T('a')].lastModified += 5;
    await w.repo.refresh();
    assert.deepEqual([short(read(w.storage, 'a')), w.repo.unnoted.size, w.repo.unsure.size], [how === 'unread' ? ['title|Task a|Renamed'] : null, 0, 0], how + ', read again');
  }
  // with lines that waited, which the journal may have: each once
  const k = await world({}, { a: '' }), kw = k.storage.write.bind(k.storage), kr = k.storage.read.bind(k.storage);
  let lost = false;
  k.storage.write = async (p, t) => { const r = await kw(p, t); if (/journal/.test(p)) throw new Error('lost'); if (p === T('a') && t.includes('Two')) { lost = true; throw new Error('lost'); } return r; };
  k.storage.read = async (p, m) => { if (lost) throw new Error('no answer'); return kr(p, m); };
  await V.save_task(k.repo, ADMIN, 'a', { title: 'One' });
  await no(V.save_task(k.repo, ADMIN, 'a', { title: 'Two' }), 'write');
  assert.deepEqual([short(read(k.storage, 'a')), k.repo.unnoted.get('a').lines.length, k.repo.unsure.size], [['title|Task a|One'], 1, 1]);
  lost = false; k.storage.write = kw;
  // also by a reading that keeps the file as it was read, as that of a save over the text its form was drawn from
  await k.repo.refresh({ hold: [T('a')] });
  assert.deepEqual([short(read(k.storage, 'a')), k.repo.unnoted.size, k.repo.unsure.size, k.repo.model.task.get('a').title], [['title|Task a|One', 'title|One|Two'], 0, 0, 'One']);
  // saved again before any reading: what the folder holds then tells whether the first write was done, and it is noted once
  for (const done of [false, true]) {
    const z = await world({}, { a: '' }), zw = z.storage.write.bind(z.storage), zr = z.storage.read.bind(z.storage);
    let off = false;
    z.storage.write = async (p, t) => { if (p !== T('a') || off === null) return zw(p, t); off = true; if (done) await zw(p, t); throw new Error('lost'); };
    z.storage.read = async (p, m) => { if (off) throw new Error('no answer'); return zr(p, m); };
    await no(V.save_task(z.repo, ADMIN, 'a', { title: 'Renamed' }), 'write');
    assert.equal(z.repo.unsure.size, 1, String(done));
    off = null;
    z.at('2027-01-05T11:00:00Z');
    if (done) { await no(V.save_task(z.repo, ADMIN, 'a', { title: 'Renamed' }), 'conflict'); assert.equal(z.repo.unsure.size, 0); await V.save_task(forcing(z.repo), ADMIN, 'a', { title: 'Renamed', priority: 'high' }); } else await V.save_task(z.repo, ADMIN, 'a', { title: 'Renamed' });
    await z.repo.refresh();
    const j = read(z.storage, 'a');
    assert.deepEqual([short(j), j.changes.map((c) => c.at), z.repo.unnoted.size, z.repo.unsure.size],
      done ? [['title|Task a|Renamed', 'priority|none|high'], [NOW, '2027-01-05T11:00:00Z'], 0, 0] : [['title|Task a|Renamed'], ['2027-01-05T11:00:00Z'], 0, 0], String(done));
  }
  // found otherwise by that reading, it is a change made elsewhere, which is not noted
  const u = await world({}, { a: '' }), uw = u.storage.write.bind(u.storage), ur = u.storage.read.bind(u.storage);
  let down = false;
  u.storage.write = async (p, t) => { const r = await uw(p, t); if (p === T('a')) { down = true; throw new Error('lost'); } return r; };
  u.storage.read = async (p, m) => { if (down && p === T('a')) throw new Error('in use'); return ur(p, m); };
  await no(V.save_task(u.repo, ADMIN, 'a', { title: 'Renamed' }), 'write');
  down = false;
  await uw(T('a'), 'schema = 1\ntitle = "Theirs"\n');
  await u.repo.refresh();
  assert.deepEqual([read(u.storage, 'a'), u.repo.unnoted.size, u.repo.unsure.size, u.repo.model.task.get('a').title], [null, 0, 0, 'Theirs']);
  // the second of two: the first is noted as before, and the second as it is found
  const w = await world({}, { b: 'position = 1\n', c: 'position = 2\n' }), write = w.storage.write.bind(w.storage), m = w.repo.model;
  w.storage.write = async (p, t) => { const r = await write(p, t); if (p === T('c')) throw new Error('lost'); return r; };
  const line = (was, now) => [{ at: NOW, by: '1', by_name: 'CSA', field: 'title', from: was.title, to: now.title }];
  await no(w.repo.save(['b', 'c'].map((id) => ({ kind: 'task', id, data: Object.assign({}, m.task.get(id), { title: 'New ' + id }), note: line }))), 'partial');
  assert.deepEqual([short(read(w.storage, 'b')), short(read(w.storage, 'c'))], [['title|Task b|New b'], ['title|Task c|New c']]);
});

// A change that could not be told (a defect) is said by its reason in `unnoted`. When older lines of the same task
// were written by that same save, the reason went with them.
test('the reason of a change that could not be told stays to be said, also when older lines of the task were written then', async () => {
  const w = await world({}, { a: '' });
  const save = (title, note) => w.repo.save([{ kind: 'task', id: 'a', data: Object.assign({}, w.repo.model.task.get('a'), { title }), note }]);
  const good = (was, now) => [{ at: NOW, by: '1', by_name: 'CSA', field: 'title', from: was.title, to: now.title }];
  w.storage.fail = (p) => /journal/.test(p);
  await save('One', good);
  w.storage.fail = null;
  await save('Two', () => { throw new Error('what changed could not be told'); });
  assert.deepEqual([short(read(w.storage, 'a')), w.repo.unnoted.get('a')], [['title|Task a|One'], { lines: [], why: 'what changed could not be told' }]);
  assert.deepEqual((await w.repo.journal('a')).waiting, []);
  await save('Three', good);
  assert.deepEqual([short(read(w.storage, 'a')), w.repo.unnoted.size], [['title|Task a|One', 'title|Two|Three'], 0], 'said until the next save');
  // and while the journal still can't be written, through the saves that follow
  const v = await world({}, { a: '' });
  const put = (title, note) => v.repo.save([{ kind: 'task', id: 'a', data: Object.assign({}, v.repo.model.task.get('a'), { title }), note }]);
  v.storage.fail = (p) => /journal/.test(p);
  await put('One', good);
  await put('Two', () => { throw new Error('what changed could not be told'); });
  await put('Three', good);
  assert.deepEqual([v.repo.unnoted.get('a').lines.length, v.repo.unnoted.get('a').why], [2, 'tasks/journal/a.toml could not be saved: disk full']);
  v.storage.fail = null;
  await v.repo.refresh();
  assert.deepEqual([short(read(v.storage, 'a')), v.repo.unnoted.get('a')], [['title|Task a|One', 'title|Two|Three'], { lines: [], why: 'what changed could not be told' }]);
  // and further readings leave it for the page to say, until the next save (found while the page was built)
  await v.repo.refresh(); await v.repo.refresh();
  assert.deepEqual(v.repo.unnoted.get('a'), { lines: [], why: 'what changed could not be told' });
  await put('Four', good);
  assert.equal(v.repo.unnoted.size, 0);
});

/* ---------- a line that names nobody ---------- */

// A save that reads the folder again first (a list, an assignee or a link chosen) may find people.toml held by another
// program for that moment: the lines then said that nobody made the change.
test('while the people can\'t be read, a line still says who the page said acts; a person who is not among them is nobody', async () => {
  const w = await world({}, { a: 'list = "1"\n' }), rd = w.storage.read.bind(w.storage);
  w.storage.read = async (p, m) => { if (p === 'people.toml') throw Object.assign(new Error('in use'), { name: 'NoModificationAllowedError' }); return rd(p, m); };
  w.storage.files['people.toml'].lastModified += 5;
  await V.save_task(w.repo, ADMIN, 'a', { list: '2', title: 'Moved' });
  assert.equal(w.repo.model.person.size, 0, 'the people were not read');
  assert.deepEqual(read(w.storage, 'a').changes.map((c) => [c.by, c.by_name, c.field]), [['1', '', 'title'], ['1', '', 'list']]);
  for (const person of [null, 7, '../1', 'A B', 'x'.repeat(41)]) {
    const e = await J.add_entry(w.repo, { person, role: 'admin' }, 'a', 'x');
    assert.deepEqual([e.by, e.by_name], [null, ''], String(person));
  }
  w.storage.read = rd;
  await w.repo.refresh();
  const gone = await J.add_entry(w.repo, { person: '99', role: 'admin' }, 'a', 'y'), known = await J.add_entry(w.repo, ADMIN, 'a', 'z');
  assert.deepEqual([gone.by, gone.by_name, known.by, known.by_name], [null, '', '1', 'CSA']);
});

// The same for what the file of the task says, by the owner's decision of 2026-12-29: a task created, completed or
// repeated by a save that finds people.toml held names who the page said acts.
// @relation(TSK-0010, scope=function)
// @relation(TSK-0011, scope=function)
test('while the people can\'t be read, a task made or completed says who the page said acts, as its journal does', async () => {
  const w = await world({}, { a: '', r: 'due = 2027-01-08\n[repeat]\nevery = 1\nunit = "days"\nfrom = "due"\n' }), rd = w.storage.read.bind(w.storage);
  w.storage.read = async (p, m) => { if (p === 'people.toml') throw Object.assign(new Error('in use'), { name: 'NoModificationAllowedError' }); return rd(p, m); };
  w.storage.files['people.toml'].lastModified += 5;
  await w.repo.refresh();
  assert.ok(w.repo.model.unread.has('people.toml'));
  const made = await V.save_task(w.repo, ADMIN, null, { title: 'New', list: '2' });
  assert.equal(made.created_by, '1');
  assert.equal((await V.complete_task(w.repo, ADMIN, 'a')).task.done_by, '1');
  assert.deepEqual((await V.complete_task(w.repo, ADMIN, 'r')).task.completions.map((c) => c.by), ['1']);
  assert.ok(read(w.storage, 'a').changes.every((c) => c.by === '1'));
  // taken back, the completion is found by who made it
  assert.equal((await V.reopen_task(w.repo, ADMIN, 'a')).done_by, null);
  for (const person of [null, 7, '../1', 'A B', 'x'.repeat(41)]) assert.equal((await V.save_task(w.repo, { person, role: 'admin' }, null, { title: 'By nobody' })).created_by, null, String(person));
  w.storage.read = rd;
  await w.repo.refresh();
  assert.equal((await V.save_task(w.repo, { person: '99', role: 'admin' }, null, { title: 'By one deleted' })).created_by, null);
});

/* ---------- a hostile file ---------- */

test('completing a repeating task with very many completions takes time in proportion to them', () => {
  const made = (n) => Array.from({ length: n }, (_, i) => ({ at: new Date(Date.UTC(2000, 0, 1) + i * 60000).toISOString().replace('.000', ''), by: '1', due: null }));
  const t = (n) => ({ title: 'x', status: 'todo', repeat: { every: 1, unit: 'days', weekdays: [], day: null, from: 'due', until: null }, due: '2027-01-05', start: null, completions: made(n), tags: [], links: [], reminders: [], checklist: [], notes: '', archived: false });
  const names = { timeZone: 'Europe/Lisbon', list: (id) => id, person: (id) => id }, who = { at: NOW, by: '1', by_name: 'CSA' };
  const before = t(60000), after = Object.assign({}, t(60001), { due: '2027-01-06' }), began = Date.now();
  after.completions[60000].due = '2027-01-05';
  assert.deepEqual(DJ.changesOf(before, after, names, who).map((c) => [c.field, c.from, c.to]), [['completed', '2027-01-05', '2027-01-06']]);
  assert.ok(Date.now() - began < 1000, (Date.now() - began) + ' ms');
});
