// Several folders as one (workspace.js, model.js): the base and restricted folders, each lost, empty, blocked or copied
// without touching the others, what is written where, and what is never written in another folder.
// @relation(STO-0048, scope=file)
// @relation(STO-0049, scope=file)
// @relation(STO-0050, scope=file)
// @relation(STO-0051, scope=file)
// @relation(SEC-0008, scope=file)
// @relation(LNK-0005, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Workspace, labelFor } = require('../app/js/workspace.js');
const { Repo } = require('../app/js/repo.js');
const { MemoryStorage } = require('../app/js/storage.js');
const io = require('../app/js/toml-io.js');
const M = require('../app/js/model.js');
const { texts, EXAMPLE } = require('./example.js');
const { PEOPLE, SETTINGS, code } = require('./services.js');

const { list, lists, task, T, watched, base, board, hr, joined } = require('./folders.js');
const ids = (ws) => ws.model.tasks.map((t) => t.id).sort();
const states = (ws) => ws.folders().map((f) => f.label + ' ' + f.state + (f.reason ? ' ' + f.reason : ''));
const said = (ws) => ws.model.problems.map((p) => p.level + ' ' + p.file + ' ' + p.where + ' ' + p.message);
const change = (ws, id, more) => ({ kind: 'task', id, data: Object.assign({}, ws.model.task.get(id), more) });
const fresh = (id, more) => ({ kind: 'task', id, data: Object.assign({}, io.parseFile(T(id), task('New ' + id)).data, more) });

test('no restricted folder: the model, the files and the saves are those of a repository', async () => {
  const files = texts(), one = new Repo(new MemoryStorage(files)), ws = new Workspace(new MemoryStorage(files));
  await one.load(); await ws.load();
  const plain = (m) => Object.assign({}, m, { refs: Object.fromEntries(Object.entries(m.refs).map(([k, v]) => [k, [...v]])) });
  assert.deepEqual(plain(ws.model), plain(one.model));
  assert.deepEqual([...ws.files.keys()], [...one.files.keys()]);
  assert.deepEqual(ws.folders(), []);
  assert.equal(ws.seen('lists'), one.seen('lists'));
  assert.equal(ws.seen('task', '1'), one.seen('task', '1'));
  assert.equal(ws.seen('task', 'none'), null);
  assert.deepEqual(await ws.refresh(), { changed: [], added: [], removed: [], folders: false });
  const was = ws.model;
  assert.equal(await ws.save([]), was);
  await ws.save([change(ws, '1', { title: 'Changed' })]);
  assert.equal(ws.model.task.get('1').title, 'Changed');
  assert.notEqual(ws.model, was);
  await assert.rejects(ws.save([change(ws, '1', { title: 'Late' })], { base: was }), code('stale'));
});

test('one and many: everything is in one model, with the people and the settings of the base', async () => {
  const ws = await joined(base(), board(), hr({ 'tasks/tasks.toml': 'schema = 1\nremind_at = "07:00"\nremind_before = 5\n' + list('h1', 'Work') }));
  assert.deepEqual(ids(ws), ['a', 'x', 'y']);
  assert.deepEqual(ws.model.lists.map((l) => l.id), ['1', '2', 'b1', 'h1']);
  assert.deepEqual(said(ws), [], 'two folders may each have a list "Work"');
  assert.deepEqual(states(ws), ['Board open', 'HR open']);
  assert.deepEqual(['a', 'x', 'y', 'none'].map((i) => M.folderOf(ws.model, 'task', i)), ['', 'board', 'hr', '']);
  assert.deepEqual(['1', 'b1', 'h1'].map((i) => M.folderOf(ws.model, 'list', i)), ['', 'board', 'hr']);
  assert.equal(M.pathOf(ws.model, 'task', 'x'), 'Board: ' + T('x'));
  assert.equal(M.pathOf(ws.model, 'lists', 'hr'), 'HR: tasks/tasks.toml');
  assert.deepEqual(ws.model.defaults, { remind_at: '09:00', remind_before: null }, 'the reminder defaults are of the base');
  assert.equal(ws.model.listsOf.get('hr').remind_at, '07:00', 'kept, for the next save of that file');
  assert.equal(ws.model.settings.organisation, 'Org');
  assert.deepEqual(ws.model.refs.tasksOfPerson.list('1'), ['x']);
  assert.deepEqual(ws.model.refs.tasksOfLink.list('task:a'), ['x']);
  assert.ok(ws.files.has('Board: ' + T('x')));
  assert.match(ws.seen('task', 'x'), /title = "X"/);
  assert.match(ws.seen('lists', 'board'), /Board/);
  assert.match(ws.seen('lists'), /Home/);
});

test('the example of a restricted folder joins the example with no problem, and is written as the application writes', async () => {
  const dir = path.join(EXAMPLE, '..', 'example-restricted'), files = texts(dir);
  const ws = await joined(new MemoryStorage(texts()), new MemoryStorage(files, 'Direção'));
  assert.deepEqual(said(ws), []);
  assert.deepEqual([ws.model.tasks.length, ws.model.lists.length, states(ws)], [13, 6, ['Direção open']]);
  for (const p of Object.keys(files)) { const f = io.parseFile(p, files[p]); assert.equal(io.serialize(f.kind, f.data), files[p], p); }
});

test('a new, empty folder is open; detaching leaves nothing of a folder', async () => {
  const ws = await joined(base(), watched({}, 'New'), board());
  assert.deepEqual(states(ws), ['New open', 'Board open']);
  await ws.detach('board');
  assert.deepEqual(ids(ws), ['a']);
  assert.doesNotMatch(JSON.stringify([...ws.files.keys(), ws.model.lists, ws.folders()]), /Board|b1/);
  await ws.detach('not there');
  assert.deepEqual(states(ws), ['New open']);
});

test('labels: a name twice, by case too, blank, very long, with marks and markup', async () => {
  const label = (name, ...taken) => labelFor(name, taken.map((l) => ({ label: l })));
  assert.equal(label('Board', 'board'), 'Board (2)');
  assert.equal(label('Board', 'Board', 'Board (2)'), 'Board (3)');
  for (const x of ['', '  ', null, undefined, '\u202e']) assert.equal(label(x), 'folder');
  assert.equal([...label('é'.repeat(300))].length, 60);
  assert.equal(label(' a\n\u202eb\u0000 '), 'a b');
  // told apart although the files have the same paths
  const ws = new Workspace(base()); await ws.load();
  await ws.attach({ key: 'k1', name: 'S', storage: board({ [T('x')]: 'broken' }) });
  await ws.attach({ key: 'k2', name: 'S', storage: hr({ [T('x')]: 'broken too', 'tasks/note.txt': 'x' }) });
  assert.deepEqual([...ws.model.blocked].sort(), ['S (2): tasks/items/x.toml', 'S (2): tasks/note.txt', 'S: tasks/items/x.toml']);
  await assert.rejects(ws.attach({ key: 'k1', name: 'Again', storage: board() }), /already attached/);
  for (const bad of [null, {}, { key: '' }, { key: 5 }]) await assert.rejects(ws.attach(bad), /needs a key/);
});

test('a folder that is gone, or refused by the browser, is unavailable: the others go on, and it comes back', async () => {
  const b = base(), x = board(), y = hr();
  x.gone = true;
  const ws = await joined(b, x, y);
  assert.deepEqual(states(ws), ['Board unavailable failed', 'HR open']);
  assert.deepEqual([ws.folders()[0].shown, ids(ws)], [false, ['a', 'y']]);
  assert.match(ws.folders()[0].message, /“Board” can't be read: .+\.$/);
  x.gone = false; x.down = Object.assign(new Error('not allowed'), { name: 'NotAllowedError' });
  assert.equal((await ws.refresh()).folders, true, 'for another reason');
  assert.equal((await ws.refresh()).folders, false);
  x.down = null;
  const back = await ws.refresh();
  assert.deepEqual([back.folders, back.added], [true, ['Board: ' + T('x'), 'Board: tasks/tasks.toml']]);
  assert.deepEqual([states(ws), ids(ws)], [['Board open', 'HR open'], ['a', 'x', 'y']]);
});

test('a folder lost, or emptied, after it was read keeps what was read, and nothing is written in it', async () => {
  for (const lose of [(s) => { s.gone = true; }, (s) => { for (const p of Object.keys(s.files)) delete s.files[p]; }]) {
    const x = board(), ws = await joined(base(), x);
    lose(x);
    assert.equal((await ws.refresh()).folders, true);
    assert.deepEqual([states(ws), ids(ws), ws.folders()[0].shown], [['Board unavailable failed'], ['a', 'x'], true]);
    assert.match(ws.folders()[0].message, /shows what it read before/);
    await assert.rejects(ws.save([change(ws, 'x', { title: 'Z' })]), (e) => { assert.equal(e.code, 'unavailable', 'not "gone": the data folder is there'); return true; });
    await assert.rejects(ws.save([fresh('n1', { list: 'b1' })]), code('unavailable'));
    assert.deepEqual(x.writes, []);
    await ws.save([change(ws, 'a', { title: 'Still' })]);
    // trying again does not lose it either
    assert.equal((await ws.retry('board')).state, 'unavailable');
    assert.deepEqual(ids(ws), ['a', 'x']);
  }
});

test('empty when it had files: unavailable until the person says it is so', async () => {
  const ws = new Workspace(base()), s = watched({}, 'Board');
  await ws.load();
  assert.equal((await ws.attach({ key: 'k', name: 'Board', storage: s, had: true })).reason, 'empty');
  assert.match(ws.folders()[0].message, /has no file, and it had some/);
  await assert.rejects(ws.save([Object.assign(fresh('n1'), { folder: 'k' })]), code('unavailable'));
  assert.equal((await ws.retry('k')).reason, 'empty');
  assert.equal((await ws.retry('k', { empty: true })).state, 'open');
  await ws.save([Object.assign(fresh('n1'), { folder: 'k' })]);
  assert.deepEqual(s.writes, [T('n1')]);
  // the files arrived with the synchronisation, through another handle
  const late = new Workspace(base()); await late.load();
  await late.attach({ key: 'k', name: 'Board', storage: watched({}), had: true });
  assert.equal((await late.retry('k', { storage: board() })).state, 'open');
  assert.deepEqual(ids(late), ['a', 'x']);
});

test('the base that fails is the whole that fails, and nothing changes', async () => {
  const b = base(), x = board(), ws = await joined(b, x), was = ws.model;
  await x.outside(T('z'), task('Z'));
  b.gone = true;
  await assert.rejects(ws.refresh(), code('gone'));
  await assert.rejects(ws.load(), code('gone'));
  assert.equal(ws.model, was);
  b.gone = false;
  assert.deepEqual((await ws.refresh()).added, ['Board: ' + T('z')]);
});

test('a data folder of its own, and the copy of another folder, are not joined', async () => {
  for (const f of ['settings.toml', 'people.toml']) {
    const x = board({ [f]: 'schema = 1\n' }), ws = await joined(base(), x);
    assert.deepEqual([states(ws), ids(ws)], [['Board unavailable own'], ['a']]);
    assert.match(ws.folders()[0].message, /data folder of its own/);
    await x.remove(f);
    assert.equal((await ws.refresh()).folders, true);
    assert.deepEqual(ids(ws), ['a', 'x']);
    await x.outside(f, 'not TOML'); // one that is not understood is one all the same
    const r = await ws.refresh();
    assert.deepEqual([r.folders, r.added, ids(ws)], [true, [], ['a']]);
  }
  // a list of the base; then of the folder before it, where the first one stays
  assert.deepEqual(states(await joined(base(), board({ 'tasks/tasks.toml': lists(['1', 'Copy']) }))), ['Board unavailable clash']);
  assert.deepEqual(states(await joined(base(), board(), hr({ 'tasks/tasks.toml': lists(['b1', 'Copy']) }))), ['Board open', 'HR unavailable clash']);
});

test('a file with an error in one folder blocks that file only', async () => {
  const ws = await joined(base(), board({ [T('w')]: 'bogus = [', 'Tasks/x.toml': 'x' }));
  assert.deepEqual(ids(ws), ['a', 'x']);
  assert.ok(said(ws).some((p) => /^error Board: tasks\/items\/w\.toml .* TOML/.test(p)), said(ws).join('\n'));
  assert.ok(said(ws).some((p) => /^error Board: Tasks /.test(p)));
  await assert.rejects(ws.save([Object.assign(fresh('w'), { folder: 'board' })]), (e) => {
    assert.equal(e.code, 'blocked'); assert.match(e.message, /^Board: /); assert.ok(e.paths.every((p) => p.startsWith('Board: '))); return true;
  });
  await ws.save([change(ws, 'a', { title: 'Fine' })]);
});

/* ---------- a task in two folders ---------- */

test('a task in two folders: the restricted one is shown, the other is reported and not lost', async () => {
  const b = base({ [T('x')]: task('X in the base', 'assignee = "2"\n') }), x = board(), ws = await joined(b, x);
  assert.deepEqual([ids(ws), ws.model.task.get('x').title], [['a', 'x'], 'X']);
  assert.deepEqual(said(ws), ['error ' + T('x') + '  is also in another folder, as Board: ' + T('x') + ', which is the one shown: a move between folders may not have finished. Compare the two, then remove the one that is not needed']);
  assert.deepEqual(ws.model.twins.get('x').map((t) => [t.folder, t.path, t.data.title]), [['', T('x'), 'X in the base']]);
  assert.ok(ws.model.blocked.has(T('x')), 'what it names holds back a delete');
  assert.deepEqual(ws.model.refs.tasksOfPerson.list('2'), []);
  await ws.save([change(ws, 'x', { title: 'Mine' })]);
  assert.deepEqual([b.writes, x.writes], [[], [T('x')]]);
  // the one that is not needed goes
  await ws.save([{ kind: 'task', id: 'x', folder: '', remove: true }]);
  assert.deepEqual([b.text(T('x')), said(ws), ws.model.twins.size], [undefined, [], 0]);
  assert.equal(ws.model.task.get('x').title, 'Mine');
});

test('a task in two folders: of two restricted the first; and not the base while the other can\'t be read', async () => {
  const two = await joined(base({ [T('x')]: task('Base') }), board(), hr({ [T('x')]: task('HR') }));
  assert.equal(two.model.task.get('x').title, 'X');
  assert.deepEqual(two.model.twins.get('x').map((t) => t.path), [T('x'), 'HR: ' + T('x')]);
  const held = await joined(base({ [T('x')]: task('Base') }), board({ [T('x')]: 'half a fi' }));
  assert.deepEqual(ids(held), ['a']);
  assert.equal(M.pathOf(held.model, 'task', 'x'), 'Board: ' + T('x'));
  await assert.rejects(held.save([fresh('x')]), code('blocked'));
});

/* ---------- links and lists between folders ---------- */

test('links and lists between folders: down to the base is fine, any other is a warning that names the folder', async () => {
  const ws = await joined(base({ [T('a')]: task('A', 'list = "b1"\nlinks = ["task:x"]\n') }), board({ [T('w')]: task('W', 'list = "1"\nlinks = ["task:a", "task:x", "task:y", "task:none", "contract:1"]\n') }), hr());
  assert.deepEqual(ws.model.problems.map((p) => p.level + ' ' + p.file + ' ' + p.where + ' ' + p.message.slice(0, 45)), [
    'warning ' + T('a') + ' list names a list of another folder (Board): a tas',
    'warning ' + T('a') + ' links[1] names a task of the restricted folder Board, ',
    'warning Board: ' + T('w') + ' list names a list of another folder (the base fold',
    'warning Board: ' + T('w') + ' links[3] names a task of the restricted folder HR, whi',
    'warning Board: ' + T('w') + ' links[4] names task none, which does not exist'
  ]);
  assert.deepEqual(ws.model.refs.tasksOfLink.list('task:x'), ['a', 'w'], 'it exists, so it counts');
});

test('a copy a synchronisation client leaves is one only in the same folder', async () => {
  const id = 'n0mbx2k4w1a7f3q', copy = id + '-laptop';
  assert.match(said(await joined(base(), board({ [T(id)]: task('M'), [T(copy)]: task('M') }))).join(), /Board: .*looks like a copy of Board: /);
  assert.deepEqual(said(await joined(base({ [T(id)]: task('M') }), board({ [T(copy)]: task('M') }))), []);
});

/* ---------- writing ---------- */

test('each change goes to the folder of its record, and a new task to that of its list', async () => {
  const b = base(), x = board(), y = hr(), ws = await joined(b, x, y);
  await ws.save([change(ws, 'x', { title: 'X2' })]);
  await ws.save([change(ws, 'a', { title: 'A2' })]);
  await ws.save([fresh('n1', { list: 'h1' })]);
  await ws.save([fresh('n2')]);
  await ws.save([Object.assign(fresh('n3'), { folder: 'board' })]);
  assert.deepEqual([b.writes, x.writes, y.writes], [[T('a'), T('n2')], [T('x'), T('n3')], [T('n1')]]);
  const l = ws.model.listsOf.get('board');
  await ws.save([{ kind: 'lists', folder: 'board', data: Object.assign({}, l, { lists: l.lists.concat({ id: 'b2', name: 'Second', colour: 'grey', position: null, archived: false, created_at: null }) }) }]);
  assert.match(x.text('tasks/tasks.toml'), /Second/);
  assert.equal(M.folderOf(ws.model, 'list', 'b2'), 'board');
  await ws.save([{ kind: 'task', id: 'x', remove: true }]);
  assert.equal(x.text(T('x')), undefined);
  await assert.rejects(ws.save([Object.assign(fresh('n4'), { folder: 'nowhere' })]), code('unavailable'));
});

test('a change made elsewhere in a restricted folder is a conflict that names it, asked with the text the form was drawn from', async () => {
  const x = board(), ws = await joined(base(), x), seen = ws.seen('task', 'x'), key = M.pathOf(ws.model, 'task', 'x');
  await x.outside(T('x'), task('Theirs'));
  await assert.rejects(ws.save([change(ws, 'x', { title: 'Mine' })]), (e) => {
    assert.deepEqual([e.name, e.code, e.overwrite, e.paths], ['RepoError', 'conflict', true, [key]]);
    assert.match(e.message, /^Board: tasks\/items\/x\.toml was changed/);
    return true;
  });
  // held, the refresh does not take it; read, the form's save still asks
  await ws.refresh({ hold: [key] });
  assert.equal(ws.model.task.get('x').title, 'X');
  await ws.refresh();
  await assert.rejects(ws.save([change(ws, 'x', { title: 'Mine' })], { seen: { [key]: seen } }), code('conflict'));
  await ws.save([change(ws, 'x', { title: 'Mine' })], { seen: { [key]: seen }, force: true });
  assert.match(x.text(T('x')), /Mine/);
  await x.outside('tasks/tasks.toml', lists(['b1', 'Board'], ['b3', 'Theirs']));
  await assert.rejects(ws.save([{ kind: 'lists', folder: 'board', data: ws.model.listsOf.get('board') }], { force: true }), (e) => { assert.equal(e.overwrite, false); return e.code === 'conflict'; });
});

test('changes of several folders: in order; refused before the first write, or partial after it', async () => {
  const b = base(), x = board(), ws = await joined(b, x);
  await ws.save([change(ws, 'x', { position: 1 }), change(ws, 'a', { position: 2 }), fresh('n1', { list: 'b1' })]);
  assert.deepEqual([b.writes, x.writes], [[T('a')], [T('x'), T('n1')]]);
  x.fail = () => new Error('disk full');
  await assert.rejects(ws.save([change(ws, 'a', { title: 'A3' }), change(ws, 'x', { title: 'X3' })]), (e) => {
    assert.deepEqual([e.code, e.paths, e.failed], ['partial', [T('a')], 'Board: ' + T('x')]);
    assert.match(e.message, /^tasks\/items\/a\.toml saved, but Board: tasks\/items\/x\.toml could not be saved: disk full/);
    return true;
  });
  assert.deepEqual([ws.model.task.get('a').title, ws.model.task.get('x').title], ['A3', 'X'], 'the model is what was written');
  x.fail = null; x.readOnly = true;
  const read = await joined(base(), x);
  assert.deepEqual(states(read), ['Board read-only']);
  await assert.rejects(read.save([change(read, 'a', { title: 'No' }), change(read, 'x', { title: 'No' })]), code('read-only'));
  assert.equal(read.model.task.get('a').title, 'A');
  const closed = base(); closed.readOnly = true;
  const half = board(), ro = await joined(closed, half);
  await assert.rejects(ro.save([change(ro, 'x', { title: 'No' }), change(ro, 'a', { title: 'No' })]), code('read-only'));
  assert.deepEqual(half.writes, []);
});

test('a write the browser does not allow makes the folder read only until it is tried again; a full disk does not', async () => {
  const x = board(), ws = await joined(base(), x), save = () => ws.save([change(ws, 'x', { title: 'X2' })]);
  x.fail = () => new Error('disk full');
  await assert.rejects(save(), code('write'));
  assert.deepEqual(states(ws), ['Board open']);
  x.fail = () => Object.assign(new Error('not allowed'), { name: 'NotAllowedError' });
  await assert.rejects(save(), code('write'));
  assert.deepEqual(states(ws), ['Board read-only']);
  x.fail = null;
  await assert.rejects(save(), code('read-only'));
  assert.equal((await ws.retry('board')).state, 'open');
  await save();
});

test('nothing of a folder is written in another, whatever the service asks', async () => {
  const b = base({ [T('old')]: task('Old', 'list = "b1"\nlinks = ["task:x"]\n') }), x = board(), y = hr(), ws = await joined(b, x, y);
  const no = (c) => assert.rejects(ws.save([].concat(c)), (e) => { assert.equal(e.code, 'folder', e.stack); assert.match(e.message, /othing was saved/); return true; });
  // what services/lists.js did when there was one folder: every list of the model in the file of the base
  await no({ kind: 'lists', data: { remind_at: null, remind_before: null, lists: ws.model.lists } });
  await no({ kind: 'lists', folder: 'hr', data: { remind_at: null, remind_before: null, lists: ws.model.lists.filter((l) => l.id === 'b1') } });
  await no(change(ws, 'a', { list: 'b1' }));
  await no(change(ws, 'x', { list: 'h1' }));
  await no(change(ws, 'x', { list: '1' }));
  await no(change(ws, 'a', { links: ['task:x'] }));
  await no(change(ws, 'y', { links: ['task:x'] }));
  await no(Object.assign(fresh('n1', { list: 'b1' }), { folder: '' }));
  await no(fresh('n1', { list: 'gone' }));
  await no([change(ws, 'a', { title: 'First' }), change(ws, 'y', { links: ['task:x'] })]);
  await assert.rejects(ws.saveCalendar('PRODID:-//TABS//', () => false), code('folder'));
  assert.deepEqual([b.writes, x.writes, y.writes], [[], [], []]);
  // what is allowed: to the base, within the folder, itself, what the file already had
  await ws.save([change(ws, 'y', { links: ['task:a', 'person:1', 'contract:3'] })]);
  await ws.save([fresh('n1', { list: 'b1', links: ['task:x'] })]);
  await ws.save([change(ws, 'old', { title: 'Old 2' })]);
  // a task goes to another folder by a move only (Gate C), and may name itself on its way
  await no(Object.assign(change(ws, 'y', { list: 'b1' }), { folder: 'board' }));
  await ws.move({ id: 'y', from: 'hr', to: 'board', data: Object.assign({}, ws.model.task.get('y'), { list: 'b1', links: ['task:y', 'task:a'] }) });
  assert.match(x.text(T('y')), /b1/);
});

test('the calendar goes to the folder said, and an error names it', async () => {
  const b = base(), x = board(), ws = await joined(b, x), cal = 'BEGIN:VCALENDAR\nPRODID:-//TABS//x\n';
  assert.equal(await ws.saveCalendar(cal, () => false, 'board'), true);
  assert.equal(await ws.saveCalendar(cal, () => true, 'board'), false);
  assert.deepEqual([b.writes, x.writes], [[], ['tasks/calendar.ics']]);
  await ws.saveCalendar(cal, () => false, '');
  assert.deepEqual(b.writes, ['tasks/calendar.ics']);
  await x.outside('tasks/calendar.ics', 'mine');
  await assert.rejects(ws.saveCalendar(cal, () => false, 'board'), (e) => { assert.match(e.message, /^Board: tasks\/calendar\.ics is not a calendar/); return e.code === 'blocked'; });
  await assert.rejects(ws.saveCalendar(cal, () => false, 'nowhere'), code('unavailable'));
  // not in a folder that is unavailable, although it could be written
  const own = board({ 'people.toml': 'schema = 1\n' }), other = await joined(base(), own);
  await assert.rejects(other.saveCalendar(cal, () => false, 'board'), code('unavailable'));
  assert.deepEqual(own.writes, []);
});

test('a folder that goes while a change is saved: that folder is unavailable, not the data folder gone', async () => {
  const x = board(), ws = await joined(base(), x);
  for (const p of Object.keys(x.files)) delete x.files[p];
  x.gone = true;
  await assert.rejects(ws.save([change(ws, 'x', { title: 'Z' })]), (e) => { assert.equal(e.code, 'unavailable', e.stack); return true; });
  assert.deepEqual([states(ws), ids(ws), x.writes], [['Board unavailable failed'], ['a', 'x'], []]);
});

test('the model takes people and settings from the base only', () => {
  const of = (folder, p, text) => Object.assign(io.parseFile(p, text), { folder });
  const m = M.build([of('', 'settings.toml', SETTINGS), of('k', 'settings.toml', 'schema = 1\norganisation = "Other"\n'), of('k', 'people.toml', PEOPLE)], [{ key: 'k', label: 'K' }]);
  assert.deepEqual([m.settings.organisation, m.people.length], ['Org', 0]);
});

test('two saves at once, a save during a refresh: one is stale, none is lost', async () => {
  const x = board(), ws = await joined(base(), x);
  const r = await Promise.allSettled([ws.save([change(ws, 'x', { title: '1' })]), ws.save([change(ws, 'a', { title: '2' })])]);
  assert.deepEqual(r.map((p) => p.status), ['fulfilled', 'rejected']);
  assert.equal(r[1].reason.code, 'stale');
  await x.outside(T('q'), task('Q'));
  const s = await Promise.allSettled([ws.refresh(), ws.save([change(ws, 'x', { title: '3' })])]);
  assert.equal(s[1].reason.code, 'stale');
  assert.deepEqual(ids(ws), ['a', 'q', 'x']);
});

test('ids named as members of an object, and 5 000 tasks in three folders', async () => {
  const odd = await joined(base({ [T('constructor')]: task('C') }), board({ [T('valueof')]: task('V', 'links = ["task:constructor"]\n') }));
  assert.deepEqual([ids(odd), said(odd)], [['a', 'constructor', 'valueof', 'x'], []]);
  const many = (n, id) => Object.fromEntries(Array.from({ length: n }, (_, i) => [T(id + i), task('T' + i, 'due = 2027-01-08\ntags = ["t"]\n')]));
  const start = performance.now(), ws = await joined(base(many(2000, 'p')), board(many(1500, 'q')), hr(many(1500, 'r')));
  assert.equal(ws.model.tasks.length, 5003);
  assert.ok(performance.now() - start < 8000, 'took ' + Math.round(performance.now() - start) + ' ms');
});

// @relation(STO-0049, scope=function)
// @relation(STO-0054, scope=function)
test('why a folder can\'t be read is said of a folder that was attached, and whether it may be only empty', async () => {
  const x = board(), ws = await joined(base(), x), now = async () => { await ws.refresh(); const f = ws.folders()[0]; return [f.message.replace(/^.*?can't be read: /, ''), f.emptied]; };
  x.gone = true;
  assert.match((await now())[0], /^it is no longer there\..*or detach it and attach it where it is now\. The page/);
  assert.equal(ws.folders()[0].emptied, false);
  x.gone = false; x.down = Object.assign(new Error('The request is not allowed by the user agent'), { name: 'NotAllowedError' });
  assert.deepEqual(await now(), ['the browser has to be allowed to use it again. The page shows what it read before.', false]);
  x.down = null;
  const files = Object.assign({}, x.files);
  for (const p of Object.keys(x.files)) delete x.files[p];
  assert.match((await now())[0], /^it has no file any more\./);
  assert.equal(ws.folders()[0].emptied, true);
  assert.equal((await ws.retry('board')).emptied, true, 'also after trying again');
  Object.assign(x.files, files);
  await ws.refresh();
  assert.deepEqual([ws.folders()[0].state, ws.folders()[0].emptied], ['open', false]);
  // lost at the moment of a write
  x.gone = true;
  delete x.files[T('x')];
  await assert.rejects(ws.save([change(ws, 'x', { title: 'Z' })]), (e) => { assert.match(e.message, /^Board: it is no longer there\..*Nothing was saved\.$/); return true; });
});

// @relation(STO-0047, scope=function)
test('the text a view was drawn from is found among the files of the view, in any folder', async () => {
  const ws = await joined(base(), board());
  const over = new Map(ws.files);
  assert.equal(ws.seen('task', 'x', over), ws.seen('task', 'x'));
  assert.equal(ws.seen('task', 'a', over), ws.seen('task', 'a'));
  assert.equal(ws.seen('lists', 'board', over), ws.seen('lists', 'board'));
  assert.equal(ws.seen('task', 'gone', over), null);
  const was = ws.seen('task', 'x');
  await ws.restricted[0].repo.storage.write('tasks/items/x.toml', task('X changed', 'list = "b1"\n'));
  await ws.refresh();
  assert.equal(ws.seen('task', 'x', over), was);
  assert.notEqual(ws.seen('task', 'x'), was);
});
