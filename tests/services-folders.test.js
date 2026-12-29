// The services over a base and restricted folders: moving a task between them, cut at every step; the copies left behind;
// lists, calendars, quick add and links of each folder; and nothing of a restricted folder ever in the base.
// @relation(TSK-0013, scope=file)
// @relation(TSK-0014, scope=file)
// @relation(LST-0004, scope=file)
// @relation(ALR-0013, scope=file)
// @relation(PPL-0003, scope=file)
// @relation(LNK-0005, scope=file)
// @relation(STO-0050, scope=file)
// @relation(SEC-0008, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../app/js/services/tasks.js');
const L = require('../app/js/services/lists.js');
const A = require('../app/js/services/alerts.js');
const P = require('../app/js/services/people.js');
const S = require('../app/js/services/settings.js');
const M = require('../app/js/model.js');
const { Workspace } = require('../app/js/workspace.js');
const { ADMIN, EDITOR, world, refused, code, form, forbidden } = require('./services.js');
const { lists, task, T, watched, base, board, hr, joined } = require('./folders.js');

const where = (ws, id) => (ws.model.task.has(id) ? M.folderOf(ws.model, 'task', id) : null);
const no = (p, name, re) => assert.rejects(p, (e) => { assert.equal(e.name === 'RepoError' ? e.code : e.name, name, e.stack); if (re) assert.match(e.message, re); return true; });
const quiet = (...s) => { for (const x of s) assert.deepEqual(x.writes, [], x.name); };

/* ---------- moving ---------- */

test('a move asks first, then goes with its other changes, to a list or to none, and back', async () => {
  const b = base(), x = board(), ws = await joined(b, x);
  await assert.rejects(V.save_task(ws, EDITOR, 'a', { list: 'b1', title: 'A2' }), (e) => {
    assert.deepEqual([e.name, e.move], ['Moving', { from: '', to: 'board' }]);
    assert.match(e.message, /from the base folder to the restricted folder “Board”.*only who has that folder.*old versions/);
    return true;
  });
  await no(V.save_task(ws, EDITOR, 'a', { list: 'b1', move: '' }), 'Moving');
  quiet(b, x);
  // x links to a, and stays: from the board to the base is no news to who has the board
  const t = await V.save_task(ws, EDITOR, 'a', { list: 'b1', title: 'A2', move: 'board' });
  assert.deepEqual([t.id, t.title, t.list, where(ws, 'a'), ws.model.problems], ['a', 'A2', 'b1', 'board', []]);
  assert.deepEqual([b.text(T('a')), b.writes, x.writes], [undefined, ['-' + T('a')], [T('a'), 'tasks/journal/a.toml']]);
  await assert.rejects(V.move_to_folder(ws, EDITOR, 'a', '', '1'), (e) => { assert.match(e.message, /everybody who has the data folder can open it/); return e.name === 'Moving'; });
  await V.move_to_folder(ws, EDITOR, 'a', '', null, '', undefined, 'without');
  assert.deepEqual([where(ws, 'a'), ws.model.task.get('a').list, x.text(T('a'))], ['', null, undefined]);
  await V.move_to_folder(ws, EDITOR, 'a', 'board', undefined, 'board');
  assert.deepEqual([where(ws, 'a'), ws.model.task.get('a').list], ['board', null], 'the list stays where it is');
  // within its folder nothing is asked
  await V.save_task(ws, EDITOR, 'a', { list: 'b1' });
  await V.save_task(ws, EDITOR, 'a', { list: 'b1', folder: 'board' });
  await V.save_task(ws, EDITOR, 'a', { list: '' });
  assert.equal(where(ws, 'a'), 'board');
});

test('refused before anything is written: a list of the wrong folder, a folder that is not there, invalid fields before the question', async () => {
  const b = base(), x = board(), y = hr(), ws = await joined(b, x, y);
  await assert.rejects(V.save_task(ws, EDITOR, 'a', { list: 'h1', folder: 'board', move: 'board' }), form({ list: /restricted folder “HR”, not of the restricted folder “Board”/ }));
  await assert.rejects(V.save_task(ws, EDITOR, 'x', { list: 'b1', folder: '', move: '' }), form({ list: /not of the base folder/ }));
  await assert.rejects(V.save_task(ws, EDITOR, null, { title: 'N', list: 'b1', folder: '' }), form({ list: /not of the base/ }));
  for (const folder of ['nowhere', 5, {}]) await no(V.save_task(ws, EDITOR, 'a', { folder, move: folder }), 'NotFound', /not open/);
  await assert.rejects(V.save_task(ws, EDITOR, 'a', { list: 'b1', title: ' ' }), form({ title: /required/ }));
  await no(V.save_task(ws, EDITOR, 'gone', { list: 'b1' }), 'NotFound');
  quiet(b, x, y);
  await forbidden(Object.assign(ws, { writes: b.writes }), [(who) => V.move_to_folder(ws, who, 'a', 'board', 'b1', 'board'), (who) => V.remove_copy(ws, who, 'a', '')]);
});

test('links: what the task names and what names it must be open to who will read it', async () => {
  const b = base({ [T('p')]: task('P', 'links = ["task:a"]\n'), [T('q')]: task('Q', 'links = ["task:q", "task:none", "person:1"]\n') });
  const x = board({ [T('z')]: task('Z', 'links = ["task:x"]\n') }), y = hr(), ws = await joined(b, x, y);
  // named from the base and from the board: to HR neither could follow it
  await assert.rejects(V.move_to_folder(ws, EDITOR, 'a', 'hr', null, 'hr'), (e) => { assert.deepEqual([e.name, e.blockers.map((t) => t.id).sort()], ['InUse', ['p', 'x']]); return true; });
  await assert.rejects(V.move_to_folder(ws, EDITOR, 'a', 'board', null, 'board'), (e) => { assert.deepEqual(e.blockers.map((t) => t.id), ['p']); return true; });
  // naming a task of the board, it can't leave it, given again or not
  for (const more of [{}, { links: ['task:x'] }]) await assert.rejects(V.save_task(ws, EDITOR, 'z', Object.assign({ folder: '', move: '' }, more)), form({ links: /names a task of the restricted folder “Board”, which not everybody/ }));
  quiet(b, x, y);
  await V.save_task(ws, EDITOR, 'z', { folder: '', links: [], move: '' });
  assert.equal(where(ws, 'z'), '');
  // naming itself, or what is not there, goes with it
  await V.move_to_folder(ws, EDITOR, 'q', 'hr', 'h1', 'hr');
  assert.deepEqual(ws.model.task.get('q').links, ['person:1', 'task:none', 'task:q']);
  // new links, without a move
  await assert.rejects(V.save_task(ws, EDITOR, 'a', { links: ['task:x'] }), form({ links: /restricted folder “Board”/ }));
  await assert.rejects(V.save_task(ws, EDITOR, 'y', { links: ['task:x'] }), form({ links: /restricted folder “Board”/ }));
  await V.save_task(ws, EDITOR, 'y', { links: ['task:a', 'task:q'] });
  // one the file had by hand is kept (STO-0040)
  const old = await joined(base({ [T('a')]: task('A', 'links = ["task:x"]\n') }), board());
  assert.deepEqual((await V.save_task(old, EDITOR, 'a', { title: 'B', links: ['task:x'] })).links, ['task:x']);
});

test('a task changed or deleted elsewhere is not moved, and it can only be reloaded', async () => {
  const b = base(), x = board(), ws = await joined(b, x), seen = ws.seen('task', 'a');
  const go = (s) => V.move_to_folder(ws, EDITOR, 'a', 'board', null, 'board', s);
  const conflict = (e) => { assert.deepEqual([e.code, e.overwrite], ['conflict', false], e.stack); return true; };
  await b.outside(T('a'), task('Theirs'));
  await assert.rejects(go(seen), conflict);
  await assert.rejects(go(), conflict);
  await ws.refresh();
  await assert.rejects(go(seen), conflict, 'the form was drawn from the older text');
  assert.deepEqual([x.writes, b.writes, b.text(T('a'))], [[], [], task('Theirs')]);
  await b.remove(T('a')); b.writes.length = 0;
  await assert.rejects(go(), (e) => { assert.match(e.message, /was deleted/); return conflict(e); });
  assert.deepEqual(x.writes, []);
});

test('a folder that can only be read, or is unavailable, gives and takes nothing', async () => {
  const b = base(), x = board(), ws = await joined(b, x);
  x.readOnly = true; const ro = await joined(b, x);
  await no(V.move_to_folder(ro, EDITOR, 'a', 'board', null, 'board'), 'read-only');
  await no(V.move_to_folder(ro, EDITOR, 'x', '', null, ''), 'read-only');
  x.readOnly = false; x.down = new Error('no drive');
  await no(V.move_to_folder(ws, EDITOR, 'a', 'board', null, 'board'), 'unavailable');
  await no(V.move_to_folder(ws, EDITOR, 'x', '', null, ''), 'unavailable');
  await no(V.complete_task(ws, EDITOR, 'x'), 'unavailable');
  b.readOnly = true; x.down = null;
  const shut = await joined(b, x);
  await no(V.move_to_folder(shut, EDITOR, 'a', 'board', null, 'board'), 'read-only');
  await no(V.move_to_folder(shut, EDITOR, 'x', '', null, ''), 'read-only');
  quiet(b, x);
});

test('two moves at once: one is done, the other is told', async () => {
  const b = base(), x = board(), ws = await joined(b, x), m = ws.model, data = Object.assign({}, m.task.get('a'), { list: null });
  const r = await Promise.allSettled([ws.move({ id: 'a', from: '', to: 'board', data }), ws.move({ id: 'a', from: '', to: 'board', data })]);
  assert.deepEqual([r[0].status, r[1].reason.code], ['fulfilled', 'stale']);
  await no(ws.move({ id: 'a', from: '', to: 'board', data }), 'folder');
  await no(ws.move({ id: 'a', from: 'board', to: 'board', data }), 'folder');
  await no(ws.move({ id: 'none', from: '', to: 'board', data }), 'folder');
  await no(ws.move({ id: 'a', from: 'board', to: '', data: Object.assign({}, data, { list: 'b1' }) }), 'folder');
});

// Every operation of the two storages during a move, by number: from the n-th on they fail (the page closed, the drive
// gone), or only the n-th does; before doing its work or after it was done.
// @relation(TSK-0013, scope=function)
test('a move cut at any step leaves the task whole in one folder at least, and says what happened', async () => {
  const outcomes = new Set(); let steps = 0;
  for (const [id, from, to] of [['a', '', 'board'], ['x', 'board', '']]) for (const late of [false, true]) for (const forever of [false, true]) {
    for (let n = 1; ; n++) {
      const b = base(), x = board(), ws = await joined(b, x); let count = 0, on = false;
      for (const s of [b, x]) for (const op of ['read', 'write', 'remove', 'list']) {
        const f = s[op];
        s[op] = async (...args) => {
          const bad = on && (++count === n || (forever && count > n));
          if (bad && !late) throw new Error('cut');
          const r = await f.call(s, ...args);
          if (bad) throw new Error('cut after');
          return r;
        };
      }
      const data = Object.assign({}, ws.model.task.get(id), { title: 'Moved', list: null });
      on = true;
      let error = null;
      try { await ws.move({ id, from, to, data }); } catch (e) { error = e; }
      on = false;
      const at = [from, to].filter((f) => (f ? x : b).text(T(id)) !== undefined), what = id + ' ' + n + (late ? ' late' : '') + (forever ? ' on' : '') + ' ' + (error && error.code);
      assert.ok(at.length >= 1, 'lost: ' + what);
      // read by somebody else afterwards, it is whole and one of its two versions
      const again = await joined(b, x), t = again.model.task.get(id);
      assert.ok(['Moved', id.toUpperCase()].includes(t.title), what);
      if (!error) assert.deepEqual([at, t.title], [[to], 'Moved'], what);
      else if (at.length === 2) {
        assert.ok(error.code === 'partial' || error.code === 'write', what);
        assert.equal(again.model.twins.size, 1);
      } else if (at[0] === to && error.code === 'journal') { // there is none, and it could not be told
        assert.equal(t.title, 'Moved', what);
      } else if (at[0] === to) { // removed, and then nothing could be read: it can only say "may be in both"
        assert.deepEqual([error.code, t.title], ['partial', 'Moved'], what); assert.match(error.message, /may now be in both/);
      } else assert.deepEqual([at, t.title], [[from], id.toUpperCase()], what);
      if (error) assert.match(error.message, /\S/);
      outcomes.add((error ? error.code : 'done') + ' ' + at.length);
      if (count < n) { assert.equal(error, null); steps += n - 1; break; }
      assert.ok(n < 60);
    }
  }
  assert.ok(steps > 20, String(steps));
  for (const o of ['done 1', 'write 1', 'partial 2']) assert.ok(outcomes.has(o), o + ' in ' + [...outcomes]);
});

test('the old file gone although removing it failed: the move is done, not undone', async () => {
  const b = base(), x = board(), ws = await joined(b, x), remove = b.remove;
  b.remove = async (p) => { await remove(p); throw new Error('the network failed'); };
  await V.move_to_folder(ws, EDITOR, 'a', 'board', null, 'board');
  assert.deepEqual([where(ws, 'a'), b.text(T('a')), ws.model.twins.size], ['board', undefined, 0]);
  assert.match(x.text(T('a')), /title = "A"/);
});

test('a source in which nothing may be removed: the copy is taken back and the folder is read only from then on', async () => {
  const b = base(), x = board(), ws = await joined(b, x);
  x.remove = async () => { throw Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }); };
  await no(V.move_to_folder(ws, EDITOR, 'x', '', null, ''), 'write', /^Board: tasks\/items\/x\.toml could not be removed, so the task was not moved: not allowed\.$/);
  assert.deepEqual([b.text(T('x')), where(ws, 'x'), ws.folders()[0].state, ws.model.problems], [undefined, 'board', 'read-only', []]);
});

test('a new file that does not read back as written: the old one is not removed', async () => {
  const b = base(), x = board(), ws = await joined(b, x), read = x.read.bind(x); let wrote = false;
  const write = x.write; x.write = async (p, t) => { const r = await write(p, t); wrote = true; return r; };
  x.read = async (p, max) => { const r = await read(p, max); return wrote && p === T('a') && r ? Object.assign({}, r, { text: r.text.slice(0, 20) }) : r; };
  await assert.rejects(V.move_to_folder(ws, EDITOR, 'a', 'board', null, 'board'), (e) => { assert.ok(['write', 'partial', 'conflict'].includes(e.code), e.stack); return true; });
  assert.match(b.text(T('a')), /title = "A"/); assert.deepEqual(b.writes, []);
});

test('the two files gone in the middle of a move: the task is written again', async () => {
  const b = base(), x = board(), ws = await joined(b, x), remove = b.remove;
  b.remove = async (p) => { await remove(p); delete x.files[T('a')]; throw new Error('cleaned by something else'); };
  await V.move_to_folder(ws, EDITOR, 'a', 'board', null, 'board');
  assert.deepEqual([where(ws, 'a'), b.text(T('a'))], ['board', undefined]);
  assert.match(x.text(T('a')), /title = "A"/);
});

test('a file that came to the destination meanwhile is not written over, nor offered to be', async () => {
  const b = base(), x = board(), ws = await joined(b, x), m = ws.model;
  await x.outside(T('a'), task('Theirs'));
  await assert.rejects(ws.move({ id: 'a', from: '', to: 'board', data: Object.assign({}, m.task.get('a'), { list: null }) }), (e) => { assert.deepEqual([e.code, e.overwrite], ['conflict', false], e.stack); return true; });
  assert.deepEqual([x.text(T('a')), b.writes], [task('Theirs'), []]);
});

test('a move over the copy a stopped one left, stopped again: that copy is put back as it was', async () => {
  const left = X.replace('list = "b1"', 'list = "1"') + 'position = 7\n', b = base({ [T('x')]: left }), x = board(), ws = await joined(b, x);
  x.remove = async () => { throw new Error('busy'); };
  await no(V.move_to_folder(ws, EDITOR, 'x', '', null, ''), 'write', /was not moved/);
  assert.match(b.text(T('x')), /list = "1"/); assert.match(b.text(T('x')), /position = 7/);
  assert.equal(x.text(T('x')), X);
});

test('back to the base, what changed meanwhile is read first: a link that now names a restricted task is refused', async () => {
  const b = base(), x = board({ [T('z')]: task('Z', 'links = ["task:w"]\n') }), ws = await joined(b, x);
  await x.outside(T('w'), task('W'));
  await assert.rejects(V.save_task(ws, EDITOR, 'z', { folder: '', move: '' }), form({ links: /restricted folder “Board”/ }));
  quiet(b, x);
});

test('a restricted task changed elsewhere, or since its form was drawn, is asked about like one of the base', async () => {
  const x = board(), ws = await joined(base(), x);
  await no(V.save_task(ws, EDITOR, 'x', { title: 'Mine' }, 'older text'), 'conflict', /Board: /);
  await x.outside(T('x'), X.replace('title = "X"', 'title = "Theirs"'));
  await no(V.save_task(ws, EDITOR, 'x', { title: 'Mine', links: [], assignee: '2' }), 'conflict');
  assert.match(x.text(T('x')), /Theirs/);
});

/* ---------- a task in two folders ---------- */

const X = task('X', 'list = "b1"\nassignee = "1"\nlinks = ["task:a"]\n');

test('the other copy: removed when it says the same, by an editor; else what differs is said', async () => {
  const b = base({ [T('x')]: X.replace('list = "b1"', 'list = "1"') + 'position = 7\n' }), x = board(), ws = await joined(b, x);
  await no(V.delete_task(ws, EDITOR, 'x'), 'TaskError', /also in the base folder, as tasks\/items\/x\.toml, so it can't be deleted/);
  await no(V.remove_copy(ws, EDITOR, 'x', 'board'), 'NotFound');
  await no(V.remove_copy(ws, EDITOR, 'a', ''), 'NotFound');
  await no(V.remove_copy(ws, EDITOR, 'none', ''), 'NotFound');
  await b.outside(T('x'), task('X other', 'due = 2027-01-08\nassignee = "1"\nlinks = ["task:a"]\n'));
  await no(V.remove_copy(ws, EDITOR, 'x', ''), 'TaskError', /differs in title, due\./);
  quiet(b, x);
  await b.outside(T('x'), X);
  assert.equal((await V.remove_copy(ws, EDITOR, 'x', '')).title, 'X');
  assert.deepEqual([b.text(T('x')), x.text(T('x')), ws.model.problems], [undefined, X, []]);
  await V.delete_task(ws, EDITOR, 'x');
});

test('a stopped move is finished by moving again; not over a copy that differs, nor with a third one', async () => {
  const b = base({ [T('x')]: X }), x = board(), ws = await joined(b, x);
  await V.move_to_folder(ws, EDITOR, 'x', '', null, '');
  assert.deepEqual([where(ws, 'x'), x.text(T('x')), ws.model.twins.size], ['', undefined, 0]);
  const c = base({ [T('x')]: task('Another') }), two = await joined(c, board());
  await no(V.move_to_folder(two, EDITOR, 'x', '', null, ''), 'TaskError', /differs in: title/);
  const three = await joined(base({ [T('x')]: X }), board(), hr());
  await no(V.move_to_folder(three, EDITOR, 'x', 'hr', null, 'hr'), 'TaskError', /can't be moved/);
  quiet(c);
});

// Decided by the owner: the copy in the base is not held back while the other can't be seen
test('while the restricted folder is unavailable the copy left in the base is a task as others; back, both are kept and told apart', async () => {
  const b = base({ [T('x')]: X.replace('list = "b1"\n', '') }), x = board(); x.down = new Error('no drive');
  const ws = await joined(b, x);
  await V.save_task(ws, EDITOR, 'x', { title: 'Changed in the base' });
  x.down = null; await ws.refresh();
  assert.deepEqual([ws.model.task.get('x').title, ws.model.twins.get('x')[0].data.title], ['X', 'Changed in the base']);
  await no(V.remove_copy(ws, EDITOR, 'x', ''), 'TaskError', /differs in title/);
});

/* ---------- a new task, and quick add ---------- */

test('a new task is kept in the folder of its list, in the one said, or in the base', async () => {
  const b = base(), x = board(), ws = await joined(b, x);
  const add = async (f) => where(ws, (await V.save_task(ws, EDITOR, null, Object.assign({ title: 'N' }, f))).id);
  assert.deepEqual([await add({}), await add({ list: 'b1' }), await add({ folder: 'board' }), await add({ folder: 'board', list: '' }), await add({ folder: '', list: '1' }), await add({ folder: null, list: '2' })], ['', 'board', 'board', 'board', '', '']);
});

test('quick add: a list that is not understood adds nothing while there are restricted folders, unavailable ones too', async () => {
  const b = base(), x = board(), y = hr(), ws = await joined(b, x, y);
  const add = (line) => V.quick_add(ws, EDITOR, line);
  await no(add('Fire Ana ^Bord'), 'TaskError', /Nothing was added: '\^Bord' is not a list of the folder, and without it the task would be kept in the base folder/);
  await no(add('Fire Ana ^Work'), 'TaskError', /is a list in more than one folder/);
  await no(add('Fire Ana ^Board ^Home'), 'TaskError', /second list.*restricted folder “Board”/);
  await no(add('Fire Ana ^"two words"'), 'TaskError');
  await x.outside('tasks/tasks.toml', lists(['b1', 'Renamed'])); // known only once the folder is read
  quiet(b, x, y);
  await ws.refresh();
  const r = await add('Plan ^renamed @nobody #x');
  assert.deepEqual([r.folder, r.task.list, r.unknown.length, r.task.title], ['board', 'b1', 1, 'Plan @nobody']);
  assert.deepEqual([(await add('Plain')).folder, (await add('Text \\^Bord')).task.title], ['', 'Text ^Bord']);
  x.down = new Error('no drive');
  const away = await joined(base(), x);
  await no(V.quick_add(away, EDITOR, 'Secret ^Renamed'), 'TaskError');
  // one folder: as before
  const w = await world();
  const one = await V.quick_add(w.repo, EDITOR, 'Call ^nowhere');
  assert.deepEqual([one.task.title, one.unknown.length, one.folder], ['Call ^nowhere', 1, '']);
});

test('quick add spells a tag as typed when only tasks of a restricted folder have it', async () => {
  const b = base(), ws = await joined(b, board({ [T('s')]: task('S', 'tags = ["ProjectX"]\n') }));
  assert.deepEqual((await V.quick_add(ws, EDITOR, 'Plain #projectx')).task.tags, ['projectx']);
  assert.deepEqual((await V.quick_add(ws, EDITOR, 'Plan ^Board #projectx')).task.tags, ['ProjectX']);
});

test('the file of a name in the model: of two folders it may begin with, the longer', () => {
  const m = M.build([], [{ key: 'l', label: 'A: B' }, { key: 's', label: 'A' }]);
  assert.deepEqual(['A: B: tasks/x', 'A: tasks/x', 'tasks/x'].map((n) => M.fileOf(m, n)), [{ folder: 'l', path: 'tasks/x' }, { folder: 's', path: 'tasks/x' }, { folder: '', path: 'tasks/x' }]);
});

/* ---------- lists, calendars, people ---------- */

test('lists: each folder has its own, with its names, its order and its defaults', async () => {
  const b = base(), y = hr({ 'tasks/tasks.toml': lists(['h1', 'Work']).replace('schema = 1\n', 'schema = 1\nremind_at = "07:00"\n') }), ws = await joined(b, board(), y);
  const l = await L.save_list(ws, EDITOR, null, { name: 'Home', folder: 'hr' }); // the base has a "Home"
  assert.equal(M.folderOf(ws.model, 'list', l.id), 'hr');
  assert.match(y.text('tasks/tasks.toml'), /remind_at = "07:00"/);
  await assert.rejects(L.save_list(ws, EDITOR, null, { name: 'work', folder: 'hr' }), form({ name: /already/ }));
  await L.save_list(ws, EDITOR, 'h1', { name: 'Works' }, ws.seen('lists', 'hr'));
  await no(L.save_list(ws, EDITOR, 'h1', { name: 'W' }, 'older text'), 'conflict', /^HR: /);
  await L.move_list(ws, EDITOR, l.id, 'h1');
  await L.move_list(ws, EDITOR, 'h1', '1'); // before a list of another folder: last
  assert.deepEqual(ws.model.listsOf.get('hr').lists.slice().sort((a, c) => a.position - c.position).map((r) => r.name), ['Home', 'Works']);
  await no(L.save_list(ws, EDITOR, null, { name: 'N', folder: 'nowhere' }), 'NotFound');
  await no(L.delete_list(ws, ADMIN, 'h1'), 'InUse');
  await L.delete_list(ws, ADMIN, l.id, ws.seen('lists', 'hr'));
  await no(L.delete_list(ws, EDITOR, 'h1'), 'Forbidden');
  quiet(b);
  const other = y.text('tasks/tasks.toml');
  await L.save_defaults(ws, ADMIN, { remind_at: '08:00' }, ws.seen('lists'));
  assert.deepEqual([b.writes, y.text('tasks/tasks.toml'), ws.model.defaults.remind_at], [['tasks/tasks.toml'], other, '08:00']);
  // the first list of a new folder; and a broken task of another folder does not hold back a delete
  const empty = watched({}, 'New'), first = await joined(base({ [T('bad')]: 'broken' }), empty);
  const only = await L.save_list(first, EDITOR, null, { name: 'First', folder: 'new' });
  await L.delete_list(first, ADMIN, only.id);
  await no(L.delete_list(first, ADMIN, '2'), 'Unreadable');
});

// @relation(ALR-0014, scope=function)
test('a task that leaves a folder leaves its calendar, and nothing else in it changes; no calendar is made for it', async () => {
  const CAL = 'tasks/calendar.ics', due = 'due = 2027-01-08\n';
  for (const kind of ['events', 'todos']) {
    const b = base({ [T('d')]: task('Fire Ana', due), [T('e')]: task('Stays', due) }), x = board({ [T('s')]: task('Back', due) }), ws = await joined(b, x);
    await A.save_calendar(ws, EDITOR, kind); await A.save_calendar(ws, EDITOR, kind, 'board');
    const other = x.text(CAL);
    // a file of the folder that is not understood would hold back a whole new calendar
    await b.outside(T('bad'), 'broken'); await ws.refresh();
    await V.move_to_folder(ws, EDITOR, 'd', 'board', 'b1', 'board');
    assert.doesNotMatch(b.text(CAL), /Fire Ana|UID:d@/); assert.match(b.text(CAL), /Stays/); assert.match(b.text(CAL), /END:VCALENDAR\r\n$/);
    assert.equal(x.text(CAL), other, 'the one it goes to is made when asked');
    await V.save_task(ws, EDITOR, 's', { folder: '', move: '' });
    assert.doesNotMatch(x.text(CAL), /Back/);
  }
  const b = base({ [T('d')]: task('D', due) }), ws = await joined(b, board());
  await V.move_to_folder(ws, EDITOR, 'd', 'board', null, 'board');
  assert.equal(b.text(CAL), undefined, 'none is made');
  // one that is not of the application, or does not have the task, is not touched
  const c = base({ [T('d')]: task('D', due), [CAL]: 'BEGIN:VCALENDAR\nUID:d@tabs\n' }), w2 = await joined(c, board());
  await V.move_to_folder(w2, EDITOR, 'd', 'board', null, 'board');
  assert.deepEqual(c.writes, ['-' + T('d')]);
  const n = base({ [T('d')]: task('D'), [T('e')]: task('E', due) }), w3 = await joined(n, board());
  await A.save_calendar(w3, EDITOR, 'events'); n.writes.length = 0;
  await V.move_to_folder(w3, EDITOR, 'd', 'board', null, 'board');
  assert.deepEqual(n.writes, ['-' + T('d')], 'without a date it was not in it');
  // one that has its lines but is of another program is left alone; one that is no text may have it, and that is said
  const f = base({ [T('d')]: task('D', due), [CAL]: 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:d@tabs\nEND:VEVENT\nEND:VCALENDAR\n' }), w4 = await joined(f, board());
  await V.move_to_folder(w4, EDITOR, 'd', 'board', null, 'board');
  assert.deepEqual(f.writes, ['-' + T('d')]);
  const g = base({ [T('d')]: task('D', due), [CAL]: null }), w5 = await joined(g, board());
  await no(V.move_to_folder(w5, EDITOR, 'd', 'board', null, 'board'), 'CalendarLeft', /is not a calendar that TABS wrote/);
  assert.equal(w5.model.folderOf.task.get('d'), 'board');
});

// @relation(ALR-0014, scope=function)
// @relation(STO-0050, scope=function)
test('a copy removed leaves the calendar too; when the calendar can\'t be written the task has moved and it is said', async () => {
  const CAL = 'tasks/calendar.ics', due = 'due = 2027-01-08\n';
  const b = base({ [T('x')]: task('Twin', due), [CAL]: 'BEGIN:VCALENDAR\r\nPRODID:-//TABS//Tasks//EN\r\nBEGIN:VEVENT\r\nUID:x@tabs\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n' }), x = board({ [T('x')]: task('Twin', due + 'list = "b1"\n') });
  const ws = await joined(b, x);
  await V.remove_copy(ws, EDITOR, 'x', '');
  assert.equal(b.text(CAL), 'BEGIN:VCALENDAR\r\nPRODID:-//TABS//Tasks//EN\r\nEND:VCALENDAR\r\n');
  const c = base({ [T('d')]: task('D', due) }), y = board(), w = await joined(c, y);
  await A.save_calendar(w, EDITOR, 'events');
  c.fail = (p) => (p === CAL ? new Error('disk full') : null);
  await no(V.move_to_folder(w, EDITOR, 'd', 'board', null, 'board'), 'CalendarLeft', /^'D' was moved, but the calendar file kept in the base folder still has it: .*disk full.*Save that calendar again/);
  assert.ok(y.text(T('d')) && !c.text(T('d')));
  assert.equal(w.model.folderOf.task.get('d'), 'board');
});

test('the calendar of a folder has its tasks only; the download has all', async () => {
  const due = 'due = 2027-01-08\n', b = base({ [T('d')]: task('In the base', due) }), x = board({ [T('s')]: task('Secret', due) }), ws = await joined(b, x);
  await A.save_calendar(ws, EDITOR, 'events');
  assert.match(b.text('tasks/calendar.ics'), /In the base/); assert.doesNotMatch(b.text('tasks/calendar.ics'), /Secret|Board/);
  assert.deepEqual(await A.save_calendar(ws, EDITOR, 'events', ''), { written: false });
  await A.save_calendar(ws, EDITOR, 'events', 'board');
  assert.match(x.text('tasks/calendar.ics'), /Secret/); assert.doesNotMatch(x.text('tasks/calendar.ics'), /In the base/); assert.match(x.text('tasks/calendar.ics'), /Tasks · Org · Board/);
  assert.match(A.calendar(ws, ADMIN, { whose: 'all' }), /Secret[\s\S]*In the base|In the base[\s\S]*Secret/);
  for (const f of ['nowhere', 5]) await no(A.save_calendar(ws, EDITOR, 'events', f), 'NotFound');
  // a file not understood holds back the calendar of its folder only
  await x.outside(T('bad'), 'broken'); await b.remove('tasks/calendar.ics');
  await A.save_calendar(ws, EDITOR, 'events');
  await no(A.save_calendar(ws, EDITOR, 'events', 'board'), 'Unreadable', /Board: tasks\/items\/bad\.toml/);
});

test('a person is not deleted while a restricted folder is unavailable, nor while a task of one, or a second copy, names them', async () => {
  const b = base({ 'settings.toml': 'schema = 1\n' }), x = board(), ws = await joined(b, x), drop = (id) => P.delete_person(ws, ADMIN, id);
  await assert.rejects(drop('1'), (e) => { assert.deepEqual([e.name, e.blockers.map((t) => t.id)], ['InUse', ['x']]); return true; });
  x.down = new Error('no drive');
  await no(drop('2'), 'Unreadable', /restricted folder “Board” is unavailable: a task there may use it/);
  x.down = null;
  await b.outside(T('x'), task('Copy', 'assignee = "2"\n'));
  await no(drop('2'), 'Unreadable', /tasks\/items\/x\.toml is a second copy of a task.*Remove the copy not needed/);
  await b.remove(T('x')); b.writes.length = 0;
  await drop('2');
  assert.deepEqual(b.writes, ['people.toml']);
});

/* ---------- what a file of a restricted folder holds back ---------- */

test('a record of a restricted folder that is not understood is said by its file', async () => {
  const x = board({ [T('bad')]: 'broken' }), ws = await joined(base(), x);
  await no(V.save_task(ws, EDITOR, 'bad', { title: 'T' }), 'Unreadable', /Board: tasks\/items\/bad\.toml is not understood/);
  await assert.rejects(V.save_task(ws, EDITOR, 'x', { links: ['task:bad'] }), form({ links: /can't be checked now|restricted/ }));
  await x.outside('tasks/tasks.toml', 'broken'); await ws.refresh();
  assert.equal((await V.save_task(ws, EDITOR, 'x', { title: 'T', list: '' })).list, 'b1', 'a list that can\'t be offered is kept (STO-0023)');
});

test('the actions of a row work in each folder, compared with what the page showed; the board writes neighbours where they are', async () => {
  const b = base({ [T('m1')]: task('M1', 'position = 1\n'), [T('m2')]: task('M2', 'position = 3\n') });
  const x = board({ [T('s1')]: task('S1', 'position = 2\n[[checklist]]\nid = "c"\ntext = "l"\n') }), ws = await joined(b, x), seen = ws.seen('task', 's1');
  await V.check_item(ws, EDITOR, 's1', 'c', true, seen);
  await no(V.check_item(ws, EDITOR, 's1', 'c', false, seen), 'Changed');
  const done = await V.complete_task(ws, EDITOR, 's1', ws.seen('task', 's1'));
  await V.undo_complete(ws, EDITOR, done.undo);
  await V.move_to_day(ws, EDITOR, 's1', '2027-01-09');
  assert.deepEqual([...new Set(x.writes)], [T('s1'), 'tasks/journal/s1.toml']); quiet(b);
  // no room between 1 and 2: a neighbour moves too, each in its folder
  await V.move_task(ws, EDITOR, 'm2', 'todo', 's1');
  const order = ws.model.tasks.filter((t) => ['m1', 'm2', 's1'].includes(t.id)).sort((p, q) => p.position - q.position).map((t) => t.id);
  assert.deepEqual(order, ['m1', 'm2', 's1']);
  // when that neighbour can only be read, nothing is written
  const c = base({ [T('m1')]: task('M1', 'position = 1\n'), [T('m2')]: task('M2', 'position = 3\n') });
  const r = board({ [T('s1')]: task('S1', 'position = 2\n'), [T('s2')]: task('S2', 'position = 1\n') }); r.readOnly = true;
  const ro = await joined(c, r); let hit = 0;
  for (const before of ['m1', 's1', 's2']) try { c.writes.length = 0; await V.move_task(ro, EDITOR, 'm2', 'todo', before); } catch (e) { hit++; assert.equal(e.code, 'read-only'); quiet(c); }
  assert.ok(hit > 0);
});

/* ---------- nothing of a restricted folder in the base ---------- */

// Every service, on both folders, with names that are found if they are anywhere in the base.
// @relation(SEC-0008, scope=function)
test('after every action of every service, no file of the base has an id, a title, a list, a tag as spelled or the name of a restricted folder', async () => {
  const b = base({ [T('b2')]: task('Second', 'tags = ["plan"]\nposition = 5\n'), [T('rep')]: task('Rep', 'due = 2027-01-05\nposition = 6\nrepeat = { every = 1, unit = "days" }\n') });
  const s = watched({ 'tasks/tasks.toml': lists(['zlist1', 'ZEBRA list'], ['zlist2', 'ZEBRA other']), 'tasks/items/ztask1.toml': task('ZEBRA one', 'list = "zlist1"\ntags = ["PLAN", "zebraTag"]\ndue = 2027-01-06\nposition = 5\n'),
    'tasks/items/ztask2.toml': task('ZEBRA two', 'tags = ["PLAN"]\nposition = 6\n') }, 'ZEBRA folder');
  const ws = await joined(b, s), Z = 'zebra folder';
  assert.equal(ws.model.tags.get('PLAN').name, 'PLAN', 'as most tasks, of both folders, write it');
  const news = [], look = (what) => { for (const p of Object.keys(b.files)) {
    assert.doesNotMatch(p + '\n' + b.files[p].text, /zebra|zlist|ztask/i, what + ' in ' + p);
    assert.doesNotMatch(b.files[p].text, /PLAN/, what + ' in ' + p); // the spelling of the restricted tasks
    for (const id of news) assert.ok(!(p + b.files[p].text).includes(id), what + ': ' + id + ' in ' + p);
  } };
  const tries = {
    'a list renamed': () => L.save_list(ws, ADMIN, '1', { name: 'Work 2' }), 'a list added': () => L.save_list(ws, ADMIN, null, { name: 'Third' }),
    'a list ordered': () => L.move_list(ws, ADMIN, '2', '1'), 'before a restricted one': () => L.move_list(ws, ADMIN, '2', 'zlist1'), 'the defaults': () => L.save_defaults(ws, ADMIN, { remind_before: 5 }),
    'a restricted list added': async () => news.push((await L.save_list(ws, ADMIN, null, { name: 'ZEBRA third', folder: Z })).id), 'a restricted list renamed': () => L.save_list(ws, ADMIN, 'zlist1', { name: 'ZEBRA list 2' }),
    'a restricted list deleted': () => L.delete_list(ws, ADMIN, 'zlist2'), 'a list deleted': () => L.delete_list(ws, ADMIN, '2'),
    'a tag': () => V.save_task(ws, EDITOR, 'a', { tags: ['plan', 'x'] }), 'a new tag': () => V.save_task(ws, EDITOR, 'a', { tags: ['plan'] }), 'quick add': () => V.quick_add(ws, EDITOR, 'Plain #plan ^"Work 2"'),
    'restricted quick add': async () => news.push((await V.quick_add(ws, EDITOR, 'ZEBRA three #new ^"ZEBRA list 2"')).task.id), 'wrong quick add': () => V.quick_add(ws, EDITOR, 'ZEBRA four ^"ZEBRA lst"'),
    'a link': () => V.save_task(ws, EDITOR, 'a', { links: ['task:ztask1'] }), 'a list of the other': () => V.save_task(ws, EDITOR, 'a', { list: 'zlist1' }), 'the base said': () => V.save_task(ws, EDITOR, 'a', { list: 'zlist1', folder: '' }),
    'a restricted task': () => V.save_task(ws, EDITOR, 'ztask1', { notes: 'n', links: ['task:a'] }), 'the board': () => V.move_task(ws, EDITOR, 'b2', 'todo', 'ztask1'), 'the board 2': () => V.move_task(ws, EDITOR, 'ztask2', 'todo', 'b2'),
    'the board 3': () => V.move_task(ws, EDITOR, 'rep', 'todo', 'ztask2'), 'complete': () => V.complete_task(ws, EDITOR, 'rep'), 'complete restricted': () => V.complete_task(ws, EDITOR, 'ztask2'), 'reopen': () => V.reopen_task(ws, EDITOR, 'ztask2'),
    'a day': () => V.move_to_day(ws, EDITOR, 'b2', '2027-01-09'), 'the calendar': () => A.save_calendar(ws, EDITOR, 'events'), 'the to-dos': () => A.save_calendar(ws, EDITOR, 'todos', ''), 'the restricted calendar': () => A.save_calendar(ws, EDITOR, 'events', Z),
    'a person': () => P.save_person(ws, ADMIN, null, { ref: 'NEW' }), 'a title': () => P.save_title(ws, ADMIN, null, { name: 'New' }), 'a person deleted': () => P.delete_person(ws, ADMIN, '4'), 'the settings': () => S.save_settings(ws, ADMIN, { organisation: 'Org 2' }),
    'the roles': () => S.set_roles(ws, ADMIN, { 3: 'editor' }), 'a move not agreed': () => V.move_to_folder(ws, EDITOR, 'ztask1', '', null), 'a move in': () => V.move_to_folder(ws, EDITOR, 'b2', Z, 'zlist1', Z), 'a restricted task deleted': () => V.delete_task(ws, EDITOR, 'ztask2'), 'a task deleted': () => V.delete_task(ws, EDITOR, 'rep')
  };
  const failed = [];
  for (const [what, f] of Object.entries(tries)) { try { await f(); } catch (e) { failed.push(what); } look(what); }
  assert.deepEqual(failed, ['wrong quick add', 'a link', 'a list of the other', 'the base said', 'a move not agreed'], 'only what must be refused was');
  // moved to the base because the person said so: the task, and not where it was
  const t = await V.move_to_folder(ws, EDITOR, 'ztask1', '', null, '', undefined, 'without');
  assert.equal(t.list, null);
  assert.doesNotMatch(Object.values(b.files).map((f) => f.text).join('\n'), /zlist|ZEBRA folder|ZEBRA list/);
});
