// Gate C: what the review of the restricted folders found (documentation/Gate C Review.md). Each test failed before
// its fix: the gate of the workspace against what no service does today, a task lost by removing its copy or by moving
// it, and a title written where everybody reads it.
// @relation(SEC-0008, scope=file)
// @relation(STO-0050, scope=file)
// @relation(STO-0052, scope=file)
// @relation(TSK-0013, scope=file)
// @relation(TSK-0014, scope=file)
// @relation(LNK-0005, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../app/js/services/tasks.js');
const M = require('../app/js/model.js');
const { EDITOR, form, forcing } = require('./services.js');
const { lists, task, T, watched, base, board, hr, joined } = require('./folders.js');

const no = (p, name, re) => assert.rejects(p, (e) => { assert.equal(e.name === 'RepoError' ? e.code : e.name, name, e.stack); if (re) assert.match(e.message, re); return true; });
const quiet = (...s) => { for (const x of s) assert.deepEqual(x.writes, [], x.name); };
const where = (ws, id) => (ws.model.task.has(id) ? M.folderOf(ws.model, 'task', id) : null);

/* ---------- the gate: whatever asks ---------- */

test('the gate: a task is written in its own folder only; another one takes it by a move', async () => {
  const b = base(), x = board({ [T('s')]: task('Secret') }), y = hr(), ws = await joined(b, x, y), s = ws.model.task.get('s');
  for (const folder of ['', 'hr']) await no(ws.save([{ kind: 'task', id: 's', folder, data: s }]), 'folder', /is of another folder/);
  await no(ws.save([{ kind: 'task', id: 'a', folder: 'board', data: ws.model.task.get('a') }]), 'folder');
  // one whose file is not understood is a task of its folder all the same
  const z = board({ [T('bad')]: 'broken' }), c = base(), other = await joined(c, z);
  await no(other.save([{ kind: 'task', id: 'bad', folder: '', data: Object.assign({}, other.model.task.get('a'), { id: 'bad' }) }]), 'folder');
  quiet(b, x, y, c, z);
  await ws.save([{ kind: 'task', id: 's', folder: 'board', data: Object.assign({}, s, { title: 'Still secret' }) }]);
  assert.deepEqual([b.writes, x.writes], [[], [T('s')]]);
});

test('the gate: a restricted folder is given lists and tasks, never people or settings', async () => {
  const b = base(), x = board(), ws = await joined(b, x), m = ws.model;
  await no(ws.save([{ kind: 'people', folder: 'board', data: { titles: m.titles, people: m.people } }]), 'folder', /Only lists and tasks/);
  await no(ws.save([{ kind: 'settings', folder: 'board', data: m.settings }]), 'folder');
  quiet(b, x);
  assert.equal(ws.folders()[0].state, 'open');
});

test('the gate: a list that is not known is not written with a task, in a save, in a move or by an undo', async () => {
  const b = base(), x = board(), ws = await joined(b, x), a = ws.model.task.get('a');
  await no(ws.save([{ kind: 'task', id: 'new', folder: '', data: Object.assign({}, a, { id: 'new', list: 'b9' }) }]), 'folder', /not known/);
  await no(ws.save([{ kind: 'task', id: 'a', data: Object.assign({}, a, { list: 'b9' }) }]), 'folder');
  await no(ws.move({ id: 'x', from: 'board', to: '', data: Object.assign({}, ws.model.task.get('x'), { list: 'b9', links: [] }) }), 'folder');
  const done = await V.complete_task(ws, EDITOR, 'a'); b.writes.length = 0;
  await no(V.undo_complete(ws, EDITOR, Object.assign({}, done.undo, { before: task('A', 'list = "b9"\n') })), 'folder');
  quiet(b, x);
  // the one its file has, by hand, stays (STO-0023)
  const c = base({ [T('old')]: task('Old', 'list = "gone"\n') }), kept = await joined(c, board());
  await V.save_task(kept, EDITOR, 'old', { title: 'Older' });
  assert.match(c.text(T('old')), /list = "gone"/);
});

test('the gate: a new link names a task that is known, of the folder or of the base; one that is no text is left to the writer', async () => {
  const b = base(), x = board(), ws = await joined(b, x), a = ws.model.task.get('a');
  await no(ws.save([{ kind: 'task', id: 'a', data: Object.assign({}, a, { links: ['task:nowhere'] }) }]), 'folder', /not known/);
  await assert.rejects(ws.save([{ kind: 'task', id: 'a', data: Object.assign({}, a, { links: [5] }) }]), /not a list of texts/);
  await ws.save([{ kind: 'task', id: 'a', data: Object.assign({}, a, { links: ['task:a', 'person:1', 'contract:9'] }) }]);
  assert.deepEqual(b.writes, [T('a')]);
});

test('the gate: a task that others link to from outside is not moved to a restricted folder', async () => {
  const b = base({ [T('p')]: task('P', 'links = ["task:a"]\n') }), x = board({ [T('x')]: task('X') }), ws = await joined(b, x);
  await no(ws.move({ id: 'a', from: '', to: 'board', data: Object.assign({}, ws.model.task.get('a'), { list: null }) }), 'folder', /linked from/);
  quiet(b, x);
});

/* ---------- links that leave a restricted folder ---------- */

test('a link to a task that is not found does not leave a restricted folder with its task; from the base it goes', async () => {
  const b = base({ [T('q')]: task('Q', 'links = ["task:gone"]\n') }), x = board({ [T('z')]: task('Z', 'links = ["task:gone", "person:1"]\n') }), y = hr(), ws = await joined(b, x, y);
  for (const to of ['', 'hr']) await assert.rejects(V.move_to_folder(ws, EDITOR, 'z', to, null, to), form({ links: /'task:gone' names a task that is not found.*Remove the link/ }));
  await no(ws.move({ id: 'z', from: 'board', to: '', data: ws.model.task.get('z') }), 'folder');
  quiet(b, x, y);
  await V.save_task(ws, EDITOR, 'z', { folder: '', links: ['person:1'], move: '' });
  await V.move_to_folder(ws, EDITOR, 'q', 'hr', null, 'hr'); // what the base had is no news to anybody
  assert.deepEqual([where(ws, 'z'), where(ws, 'q'), ws.model.task.get('q').links], ['', 'hr', ['task:gone']]);
});

/* ---------- a task is never removed with its copy ---------- */

const X = task('X', 'assignee = "1"\nlinks = ["task:a"]\n');

test('the other copy is not removed while the task itself can\'t be read now', async () => {
  const b = base({ [T('x')]: X }), x = board({ [T('x')]: X }), ws = await joined(b, x);
  x.down = new Error('no drive'); delete x.files[T('x')]; // gone with the drive: nobody knows
  await no(V.remove_copy(ws, EDITOR, 'x', ''), 'unavailable');
  assert.equal(b.text(T('x')), X);
  // the folder reads, and the file of the task is no longer there, or no longer the same
  x.down = null; await x.outside(T('x'), X); await ws.refresh();
  const refresh = ws.refresh.bind(ws);
  for (const change of [() => { delete x.files[T('x')]; }, () => x.outside(T('x'), X.replace('"X"', '"Theirs"'))]) {
    ws.refresh = async (o) => { const r = await refresh(o); await change(); return r; }; // just after it was read again
    await no(V.remove_copy(ws, EDITOR, 'x', ''), 'conflict', /so its copy was not removed/);
    assert.equal(b.text(T('x')), X);
    ws.refresh = refresh; await x.outside(T('x'), X); await ws.refresh();
  }
  quiet(b);
  await V.remove_copy(ws, EDITOR, 'x', '');
  assert.deepEqual([b.text(T('x')), x.text(T('x'))], [undefined, X]);
  // nor, whatever asks, while the task itself is not understood: the copy may be all that is
  const c = base({ [T('x')]: X }), broken = await joined(c, board({ [T('x')]: 'broken' }));
  await no(broken.save([{ kind: 'task', id: 'x', folder: '', remove: true }]), 'folder', /is not understood/);
  quiet(c);
});

// @relation(STO-0052, scope=function)
test('one folder attached twice: removing "the other copy", or moving to "the other folder", does not remove the task', async () => {
  const s = watched({ [T('k')]: task('K') }, 'S'), ws = await joined(base());
  await ws.attach({ key: 's1', name: 'S', storage: s }); await ws.attach({ key: 's2', name: 'S', storage: s });
  assert.deepEqual([where(ws, 'k'), ws.model.twins.get('k').map((t) => t.folder)], ['s1', ['s2']]);
  await no(V.remove_copy(ws, EDITOR, 'k', 's2'), 'folder', /left the task in no folder.*same folder attached twice.*written again.*detach one/);
  assert.equal(s.text(T('k')), task('K'));
  await ws.refresh();
  await no(V.move_to_folder(ws, EDITOR, 'k', 's2', null, 's2'), 'folder', /same folder/);
  assert.equal(s.text(T('k')), task('K'));
  // the base itself, when it has neither people nor settings to tell it by
  const only = watched({ [T('k')]: task('K') }, 'data'), self = await joined(only);
  await self.attach({ key: 'again', name: 'data', storage: only });
  await no(V.remove_copy(self, EDITOR, 'k', ''), 'folder', /same folder/);
  assert.equal(only.text(T('k')), task('K'));
});

// One removes "the other copy" while another, elsewhere, finishes the move the other way: each removes one file
test('the two files of a task removed by two people at the same moment: the task is written again', async () => {
  const b = base({ [T('x')]: X }), x = board({ [T('x')]: X }), ws = await joined(b, x), remove = b.remove;
  b.remove = async (p) => { await remove(p); delete x.files[T('x')]; };
  await no(V.remove_copy(ws, EDITOR, 'x', ''), 'folder', /left the task in no folder.*written again/);
  assert.deepEqual([b.text(T('x')), x.text(T('x'))], [undefined, X]);
  await ws.refresh();
  assert.deepEqual([where(ws, 'x'), ws.model.problems], ['board', []]);
});

test('the two files gone in the middle of a move to a folder with nothing else: the task is written again', async () => {
  const b = base(), x = watched({}, 'New'), ws = await joined(b, x), remove = b.remove;
  b.remove = async (p) => { await remove(p); delete x.files[T('a')]; throw new Error('cleaned by something else'); };
  await V.move_to_folder(ws, EDITOR, 'a', 'new', null, 'new');
  assert.deepEqual([where(ws, 'a'), b.text(T('a'))], ['new', undefined]);
  assert.match(x.text(T('a')), /title = "A"/);
});

/* ---------- quick add ---------- */

test('quick add: a list is not guessed while the lists of an attached folder are not known', async () => {
  const b = base(), y = hr(); y.down = new Error('no drive');
  const ws = await joined(b, board(), y);
  // HR has a "Work" too, and nobody can tell now
  for (const line of ['Fire Ana ^Work', 'Fire Ana ^Board']) await no(V.quick_add(ws, EDITOR, line), 'TaskError', /Nothing was added: the lists of the restricted folder “HR” can't be read now.*would be kept in/);
  quiet(b);
  assert.equal((await V.quick_add(ws, EDITOR, 'Plain')).folder, '');
  y.down = null; await ws.refresh();
  await no(V.quick_add(ws, EDITOR, 'Fire Ana ^Work'), 'TaskError', /more than one folder/);
  assert.equal((await V.quick_add(ws, EDITOR, 'Plan ^Board')).folder, 'board');
});

/* ---------- what the separate reviewer found ---------- */

// The page runs a service again with every save forced, on an object made from the repository (main.js, forcing)
test('a move asked through an object made from the workspace is known to the workspace itself', async () => {
  const b = base(), x = board(), ws = await joined(b, x), forced = forcing(ws);
  await V.move_to_folder(forced, EDITOR, 'a', 'board', 'b1', 'board');
  assert.deepEqual([where(ws, 'a'), Object.keys(forced).sort()], ['board', ['load', 'refresh', 'save']]);
  b.writes.length = 0;
  await V.save_task(ws, EDITOR, 'a', { title: 'Secret' });
  assert.match(x.text(T('a')), /Secret/); quiet(b);
  // and every other member that changes it
  const bare = Object.create(ws);
  await bare.detach('board'); await bare.attach({ key: 'hr', name: 'HR', storage: hr() }); await bare.refresh(); await bare.saveCalendar('BEGIN:VCALENDAR\nPRODID:-//TABS//x\n', () => false, '');
  await bare.save([{ kind: 'task', id: 'y', data: Object.assign({}, ws.model.task.get('y'), { title: 'Y2' }) }]);
  assert.deepEqual([Object.keys(bare), ws.folders().map((f) => f.key), where(ws, 'y'), ws.model.task.get('y').title], [[], ['hr'], 'hr', 'Y2']);
});

test('an empty file is no task: the one a cut save left in a restricted folder does not hide the task of the base', async () => {
  const b = base(), x = board({ [T('a')]: ' \n# nothing\n' }), ws = await joined(b, x);
  assert.deepEqual([where(ws, 'a'), ws.model.twins.size, ws.model.problems.map((p) => p.file + ' ' + p.message.slice(0, 8))], ['', 0, ['Board: tasks/items/a.toml is empty']]);
  await V.save_task(ws, EDITOR, 'a', { title: 'A2' });
  assert.match(b.text(T('a')), /A2/);
  // one that is not understood may be a newer one: it is still the task, and the problem does not say it is shown
  const other = await joined(base(), board({ [T('a')]: 'schema = 2\n' }));
  assert.equal(other.model.task.has('a'), false);
  assert.match(other.model.problems.filter((p) => p.file === T('a'))[0].message, /is the task, and is not understood/);
});

test('of two restricted folders with the same task, every device shows the same one, whatever the order they were attached in', async () => {
  const files = () => [base(), board({ [T('t')]: task('T') }), hr({ [T('t')]: task('T') })];
  const [b1, x1, y1] = files(), [b2, x2, y2] = files();
  const d1 = await joined(b1, x1, y1), d2 = await joined(b2, y2, x2);
  assert.deepEqual([where(d1, 't'), where(d2, 't')], ['board', 'board'], 'the folder whose first list has the lower id');
  assert.deepEqual([d1.model.twins.get('t')[0].folder, d2.model.twins.get('t')[0].folder], ['hr', 'hr']);
  // by the lists and not by the names, which a person may change on one device
  const zeta = () => watched({ 'tasks/tasks.toml': lists(['a1', 'L']), [T('t')]: task('T') }, 'Zeta'), alpha = () => watched({ 'tasks/tasks.toml': lists(['z1', 'L']), [T('t')]: task('T') }, 'Alpha');
  assert.deepEqual([where(await joined(base(), zeta(), alpha()), 't'), where(await joined(base(), alpha(), zeta()), 't')], ['zeta', 'zeta']);
  // without lists, by their names
  const d3 = await joined(base(), watched({ [T('t')]: task('T') }, 'Zeta'), watched({ [T('t')]: task('T') }, 'alpha'));
  assert.equal(where(d3, 't'), 'alpha');
});

test('a folder the application itself leaves with no file is not taken for one that was lost', async () => {
  const s = watched({ [T('s')]: task('S') }, 'Solo'), ws = await joined(base(), s);
  await V.delete_task(ws, EDITOR, 's');
  assert.deepEqual([ws.folders()[0].state, ws.folders()[0].reason], ['open', null]);
  const t = await V.save_task(ws, EDITOR, null, { title: 'again', folder: 'solo' });
  await V.move_to_folder(ws, EDITOR, t.id, '', null, '');
  assert.deepEqual([ws.folders()[0].state, where(ws, t.id)], ['open', '']);
  // emptied elsewhere, it is still a folder that was lost
  const lost = watched({ [T('s')]: task('S') }, 'Solo'), other = await joined(base(), lost);
  delete lost.files[T('s')]; await other.refresh();
  assert.equal(other.folders()[0].state, 'unavailable');
});

// As storage.js FolderStorage when the folder itself is no longer there: nothing is read, and a remove says nothing
const vanishing = (s) => {
  const read = s.read.bind(s), remove = s.remove.bind(s);
  s.read = async (p, max) => (s.gone ? null : read(p, max)); s.remove = async (p) => (s.gone ? undefined : remove(p));
  return s;
};

test('a folder that goes away in the middle of a move is not taken for a file that was removed', async () => {
  const b = base(), x = vanishing(board({ [T('z')]: task('Z') })), y = hr(), ws = await joined(b, x, y), write = y.write.bind(y);
  y.write = async (p, t) => { const r = await write(p, t); x.gone = true; return r; }; // just after the new copy is written
  await no(V.move_to_folder(ws, EDITOR, 'z', 'hr', null, 'hr'), 'partial', /may now be in both folders/);
  // nor, after a copy was removed, for one folder attached twice
  const c = base({ [T('x')]: X }), z = vanishing(board({ [T('x')]: X })), two = await joined(c, z), remove = c.remove;
  c.remove = async (p) => { await remove(p); z.gone = true; };
  await V.remove_copy(two, EDITOR, 'x', '');
  assert.deepEqual([c.text(T('x')), z.files[T('x')].text], [undefined, X]);
});

test('a task changed elsewhere while it was being moved: the copy is taken back, and it is told as a change, with nothing to overwrite', async () => {
  const b = base(), x = board(), ws = await joined(b, x), write = x.write.bind(x);
  x.write = async (p, t) => { const r = await write(p, t); await b.outside(T('a'), task('Theirs')); return r; };
  await assert.rejects(V.move_to_folder(ws, EDITOR, 'a', 'board', null, 'board'), (e) => {
    assert.deepEqual([e.code, e.overwrite, e.paths], ['conflict', false, [T('a')]], e.stack);
    assert.match(e.message, /was changed since it was read, so the task was not moved/); assert.doesNotMatch(e.message, /overwrite/);
    return true;
  });
  assert.deepEqual([b.text(T('a')), x.text(T('a'))], [task('Theirs'), undefined]);
});

test('quick add: nor is a list guessed while the file of lists of a folder is not understood', async () => {
  const b = base(), ws = await joined(b, hr({ 'tasks/tasks.toml': 'schema = 1\n[[lists]\nid = "h1"\nname = "Work"\n' }));
  assert.deepEqual([ws.folders()[0].state, ws.folders()[0].shown], ['open', true]);
  await no(V.quick_add(ws, EDITOR, 'Salary of Rui ^Work'), 'TaskError', /the lists of the restricted folder “HR” can't be read now/);
  quiet(b);
});

test('what is asked without saying it whole: a folder that is no text, a move to no folder; and the question of a move names the calendar', async () => {
  const b = base(), x = board(), ws = await joined(b, x), a = ws.model.task.get('a');
  for (const folder of [null, 0, false, {}, ['board']]) await no(ws.save([{ kind: 'task', id: 'new', folder, data: Object.assign({}, a, { id: 'new', list: null }) }]), 'folder', /which folder/);
  for (const folder of [undefined, null, 5]) await no(V.move_to_folder(ws, EDITOR, 'x', folder), 'NotFound');
  quiet(b, x);
  await no(V.move_to_folder(ws, EDITOR, 'a', 'board', null), 'Moving', /calendar file kept in the base folder, if there is one, has it until it is saved again/);
});

test('labels: two names that only look different to a program are one name', () => {
  const { labelFor } = require('../app/js/workspace.js');
  assert.equal(labelFor('Cafe\u0301', [{ label: 'Caf\u00e9' }]), 'Caf\u00e9 (2)');
  assert.equal(labelFor('H\u200bR\ufeff\u061c', [{ label: 'HR' }]), 'HR (2)');
});
