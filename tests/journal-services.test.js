// The journal in the services: what each action notes, what people write and who corrects it, and what becomes of a
// journal when its task goes to another folder, is deleted, or has a copy removed.
// @relation(TSK-0012, scope=file)
// @relation(TSK-0017, scope=file)
// @relation(TSK-0019, scope=file)
// @relation(TSK-0020, scope=file)
// @relation(SEC-0008, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../app/js/services/tasks.js');
const J = require('../app/js/services/journal.js');
const M = require('../app/js/model.js');
const io = require('../app/js/toml-io.js');
const { ADMIN, EDITOR, NOW, world, refused, code, form, forbidden, forcing } = require('./services.js');
const { task, T, base, board, hr, joined } = require('./folders.js');

const JP = (id) => 'tasks/journal/' + id + '.toml';
const entry = (id, more) => Object.assign({ id, at: '2027-01-01T08:00:00Z', by: '2', by_name: 'JPM', text: 'Text ' + id, edited_at: null, edited_by: null, edited_by_name: '' }, more);
const line = (field, from = '', to = '', more) => Object.assign({ at: '2027-01-02T08:00:00Z', by: '1', by_name: 'CSA', field, from, to }, more);
const file = (entries = [], changes = []) => io.serialize('journal', { entries, changes });
const read = (s, id) => { const f = s.files[JP(id)]; if (!f) return null; const d = io.parseFile(JP(id), f.text).data; return { entries: d.entries, changes: d.changes }; };
const short = (j) => j && j.entries.map((e) => e.text).concat(j.changes.map((c) => [c.field, c.from, c.to].join('|')));
const no = (p, name, re) => assert.rejects(p, (e) => { assert.equal(e.name === 'RepoError' ? e.code : e.name, name, e.stack); if (re) assert.match(e.message, re); return true; });
const where = (ws, id) => (ws.model.task.has(id) ? M.folderOf(ws.model, 'task', id) : null);

/* ---------- what each action notes ---------- */

test('every action notes what it changed, with who did it and when', async () => {
  const w = await world({}, { a: 'due = 2027-01-08\nlist = "1"\n[[checklist]]\nid = "c"\ntext = "Call"\n', r: 'due = 2027-01-05\nrepeat = { every = 1, unit = "days" }\n', b: 'position = 1\n', c: 'position = 2\n', d: 'position = 3\n' });
  let n = 0;
  const did = async (id, act, lines) => {
    const out = await act(), all = short(read(w.storage, id)) || [];
    assert.deepEqual(all.slice(n), lines); n = all.length;
    return out;
  };
  await did('a', () => V.save_task(w.repo, EDITOR, 'a', { title: 'New', due: '2027-01-15', assignee: '1', list: '2', notes: 'x', tags: ['t'] }),
    ['title|Task a|New', 'list|Work|Home', 'assignee||CSA', 'due|2027-01-08|2027-01-15', 'tags||t', 'notes||']);
  assert.deepEqual(read(w.storage, 'a').changes[0], { at: NOW, by: '2', by_name: 'JPM', field: 'title', from: 'Task a', to: 'New' });
  await did('a', () => V.save_task(w.repo, EDITOR, 'a', { title: 'New', due: '2027-01-15' }), []);
  await did('a', () => V.check_item(w.repo, EDITOR, 'a', 'c', true), ['ticked||Call']);
  await did('a', () => V.move_to_day(w.repo, EDITOR, 'a', '2027-01-16'), ['due|2027-01-15|2027-01-16']);
  await did('a', () => V.move_task(w.repo, EDITOR, 'a', 'doing', null), ['status|todo|doing']);
  const done = await did('a', () => V.complete_task(w.repo, EDITOR, 'a'), ['status|doing|done']);
  await did('a', () => V.undo_complete(w.repo, EDITOR, done.undo), ['status|done|doing']);
  await did('a', () => V.save_task(w.repo, EDITOR, 'a', { status: 'done', archived: true }), ['status|doing|done', 'archived||yes']);
  await did('a', () => V.reopen_task(w.repo, EDITOR, 'a'), ['status|done|todo']);
  n = 0;
  const next = await did('r', () => V.complete_task(w.repo, EDITOR, 'r'), ['completed|2027-01-05|2027-01-06']);
  await did('r', () => V.undo_complete(w.repo, EDITOR, next.undo), ['undone|2027-01-06|2027-01-05']);
  // within its column nothing is noted, of the task nor of the neighbours that make room
  await V.move_task(w.repo, EDITOR, 'd', 'todo', 'c');
  await V.move_task(w.repo, EDITOR, 'd', 'todo', 'b');
  assert.deepEqual(['b', 'c', 'd'].map((id) => read(w.storage, id)), [null, null, null]);
  const t = await V.save_task(w.repo, EDITOR, null, { title: 'Fresh', due: '2027-01-05' }), q = await V.quick_add(w.repo, EDITOR, 'Quick tomorrow');
  assert.deepEqual([read(w.storage, t.id), read(w.storage, q.task.id)], [null, null]);
  assert.deepEqual([w.repo.unnoted.size, w.repo.model.problems], [0, []]);
});

test('the same repetition typed again is no change; "overwrite" notes what was there; nobody chosen notes nobody', async () => {
  const w = await world({}, { a: 'due = 2027-01-05\nrepeat = { every = 2, unit = "weeks", weekdays = ["tue"] }\n' });
  await V.save_task(w.repo, { person: null, role: 'editor' }, 'a', { priority: 'high', repeat: { every: '2', unit: 'weeks', weekdays: ['tue'], day: '', from: 'due', until: '' } });
  assert.deepEqual([short(read(w.storage, 'a')), read(w.storage, 'a').changes[0].by, read(w.storage, 'a').changes[0].by_name], [['priority|none|high'], null, '']);
  await w.outside(T('a'), task('Theirs'));
  await no(V.save_task(w.repo, EDITOR, 'a', { title: 'Mine' }), 'conflict');
  await V.save_task(forcing(w.repo), EDITOR, 'a', { title: 'Mine' });
  assert.ok(short(read(w.storage, 'a')).includes('title|Theirs|Mine'));
});

test('a list of another restricted folder is never named, whatever the task says', async () => {
  const b = base({ [T('odd')]: task('Odd', 'list = "h1"\n') }), h = hr(), ws = await joined(b, h);
  await V.save_task(ws, EDITOR, 'odd', { list: '1' });
  assert.deepEqual(short(read(b, 'odd')), ['list||Work']);
  await V.save_task(ws, EDITOR, 'y', { list: '' });
  assert.deepEqual(short(read(h, 'y')), ['list|Work|'], 'one of its own folder is');
});

/* ---------- what people write ---------- */

const written = async (who, more) => world({ [JP('a')]: file([entry('e1', more), entry('e2', { by: '1', by_name: 'CSA' }), entry('e3', { by: null, by_name: '' })], [line('title', 'x', 'y')]) }, { a: '' });

test('an entry: who writes it and when; with the changes, and only in the journal', async () => {
  const w = await world({}, { a: '' });
  const e = await J.add_entry(w.repo, EDITOR, 'a', '  First\r\nsecond [[task:a]] <b>\u{1F600}  ');
  assert.deepEqual(Object.assign({}, e, { id: '' }), { id: '', at: NOW, by: '2', by_name: 'JPM', text: 'First\nsecond [[task:a]] <b>\u{1F600}', edited_at: null, edited_by: null, edited_by_name: '' });
  assert.deepEqual([w.writes, read(w.storage, 'a')], [[JP('a')], { entries: [e], changes: [] }]);
  await V.save_task(w.repo, EDITOR, 'a', { title: 'New' });
  assert.deepEqual(short(read(w.storage, 'a')), [e.text, 'title|Task a|New']);
  const alone = await J.add_entry(w.repo, { person: null, role: 'editor' }, 'a', 'x');
  const gone = await J.add_entry(w.repo, { person: '99', role: 'admin' }, 'a', 'y');
  assert.deepEqual([alone.by, alone.by_name, gone.by], [null, '', null]);
  assert.equal(new Set(read(w.storage, 'a').entries.map((x) => x.id)).size, 3);
});

test('the text of an entry: required, not blank, at most 5000 characters, no null; nothing is written otherwise', async () => {
  const w = await written();
  for (const bad of ['', '  \n ', null, undefined, 'a\u0000b', 'x'.repeat(5001), '\u{1F600}'.repeat(5001)]) {
    await assert.rejects(J.add_entry(w.repo, EDITOR, 'a', bad), form({ text: /./ }));
    await assert.rejects(J.edit_entry(w.repo, EDITOR, 'a', 'e1', bad), form({ text: /./ }));
  }
  assert.deepEqual(w.writes, []);
  await J.add_entry(w.repo, EDITOR, 'a', '\u{1F600}'.repeat(5000));
  assert.equal((await w.repo.journal('a')).problems.length, 0);
});

test('an entry is corrected and deleted by who wrote it and by an administrator; of nobody\'s, only by the latter', async () => {
  const w = await written(), nobody = { person: null, role: 'editor' }, other = { person: '4', role: 'editor' };
  await forbidden(w, [(who) => J.add_entry(w.repo, who, 'a', 'x'), (who) => J.edit_entry(w.repo, who, 'a', 'e1', 'x'), (who) => J.delete_entry(w.repo, who, 'a', 'e1')]);
  for (const [who, id] of [[other, 'e1'], [nobody, 'e1'], [EDITOR, 'e2'], [EDITOR, 'e3'], [nobody, 'e3'], [{ person: '99', role: 'editor' }, 'e3']]) {
    await no(J.edit_entry(w.repo, who, 'a', id, 'x'), 'Forbidden', /Only who wrote/);
    await no(J.delete_entry(w.repo, who, 'a', id), 'Forbidden', /Only who wrote/);
  }
  assert.deepEqual(w.writes, []);
  w.at('2027-01-06T09:00:00Z');
  const e = await J.edit_entry(w.repo, EDITOR, 'a', 'e1', 'Better\r\n');
  assert.deepEqual(e, entry('e1', { text: 'Better', edited_at: '2027-01-06T09:00:00Z', edited_by: '2', edited_by_name: 'JPM' }), 'still of its author and moment');
  assert.deepEqual(read(w.storage, 'a').entries[0], e);
  w.at('2027-01-06T10:00:00Z');
  const by = entry('e1', { text: 'By another', edited_at: '2027-01-06T10:00:00Z', edited_by: '1', edited_by_name: 'CSA' });
  assert.deepEqual([await J.edit_entry(w.repo, ADMIN, 'a', 'e1', 'By another'), read(w.storage, 'a').entries[0]], [by, by], 'of its author, and corrected by the administrator');
  const n = w.writes.length;
  await J.edit_entry(w.repo, ADMIN, 'a', 'e3', 'Text e3');
  await J.edit_entry(w.repo, EDITOR, 'a', 'e1', 'By another');
  assert.equal(w.writes.length, n, 'the same text: nothing to write, and who corrected it stays');
  assert.deepEqual(read(w.storage, 'a').entries[0], by);
  // an administrator who did not say who they are, or who is gone: nobody, and not who corrected it before
  for (const [person, text] of [[null, 'Nobody'], ['99', 'Gone']]) {
    await J.edit_entry(w.repo, { person, role: 'admin' }, 'a', 'e1', text);
    assert.deepEqual(read(w.storage, 'a').entries[0], Object.assign({}, by, { text, edited_by: null, edited_by_name: '' }));
  }
  await J.delete_entry(w.repo, EDITOR, 'a', 'e1');
  for (const id of ['e2', 'e3']) await J.delete_entry(w.repo, ADMIN, 'a', id);
  assert.deepEqual(read(w.storage, 'a'), { entries: [], changes: [line('title', 'x', 'y')] }, 'what was noted stays');
});

// @relation(STO-0047, scope=function)
test('an entry, or its task, changed or deleted elsewhere: nothing is written over; one of a colleague is kept', async () => {
  const w = await written(), shown = entry('e1');
  await w.outside(JP('a'), file([entry('e1', { text: 'Theirs', edited_at: '2027-01-03T00:00:00Z' }), entry('new')]));
  await no(J.edit_entry(w.repo, EDITOR, 'a', 'e1', 'Mine', shown), 'Changed');
  await no(J.delete_entry(w.repo, EDITOR, 'a', 'e1', shown), 'Changed');
  await no(J.delete_entry(w.repo, EDITOR, 'a', 'e1', Object.assign({}, shown, { text: 'Theirs' })), 'Changed', /again/);
  await no(J.delete_entry(w.repo, EDITOR, 'a', 'e1', entry('e1', { edited_at: '2027-01-03T00:00:00Z' })), 'Changed', /again/); // by hand, with the same moment
  await no(J.edit_entry(w.repo, ADMIN, 'a', 'e2', 'x'), 'NotFound');
  await no(J.delete_entry(w.repo, ADMIN, 'a', 'constructor'), 'NotFound');
  assert.deepEqual(w.writes, []);
  await J.edit_entry(w.repo, EDITOR, 'a', 'e1', 'Mine', entry('e1', { text: 'Theirs', edited_at: '2027-01-03T00:00:00Z' }));
  assert.deepEqual(short(read(w.storage, 'a')), ['Mine', 'Text new']);
  await no(J.add_entry(w.repo, EDITOR, 'none', 'x'), 'NotFound');
  delete w.storage.files[T('a')];
  const n = w.writes.length;
  await no(J.add_entry(w.repo, EDITOR, 'a', 'x'), 'folder', /no longer there/);
  await no(J.delete_entry(w.repo, EDITOR, 'a', 'new'), 'folder');
  assert.equal(w.writes.length, n);
});

test('an entry in a journal not understood, or that can\'t be written, is refused and said; many at once are all kept', async () => {
  const w = await world({ [JP('a')]: 'schema = 9\n' }, { a: '', b: '' });
  await no(J.add_entry(w.repo, EDITOR, 'a', 'x'), 'blocked', /tasks\/journal\/a\.toml has a problem/);
  await Promise.all(Array.from({ length: 12 }, (_, i) => J.add_entry(w.repo, EDITOR, 'b', 'n' + i)));
  assert.equal(read(w.storage, 'b').entries.length, 12);
  w.storage.fail = () => true;
  await no(J.add_entry(w.repo, EDITOR, 'b', 'x'), 'write', /disk full/);
  const rd = w.storage.read; w.storage.read = async () => { throw new Error('in use'); };
  await no(J.add_entry(w.repo, EDITOR, 'b', 'x'), 'write', /could not be read to check it.*in use/);
  w.storage.read = rd;
  assert.equal(w.repo.unnoted.size, 0);
});

test('in a restricted folder: the entry is there and nowhere else; refused while the folder can\'t be used', async () => {
  const b = base(), x = board(), ws = await joined(b, x);
  const e = await J.add_entry(ws, EDITOR, 'x', 'secret');
  assert.deepEqual([b.writes, x.writes, (await ws.journal('x')).data.entries], [[], [JP('x')], [e]]);
  await J.edit_entry(ws, EDITOR, 'x', e.id, 'secret 2', e);
  x.files[JP('x')] = { text: 'bad', lastModified: 9 };
  assert.deepEqual((await ws.journal('x')).problems.map((p) => p.file), ['Board: ' + JP('x')]);
  await no(J.add_entry(ws, EDITOR, 'x', 'y'), 'blocked', /^Board: /);
  const rd = x.read;
  x.read = async function (p, n) { if (p === JP('x')) throw Object.assign(new Error('not now'), { name: 'NotAllowedError' }); return rd.call(this, p, n); };
  await no(J.add_entry(ws, EDITOR, 'x', 'y'), 'write');
  assert.equal(ws.folders()[0].state, 'open', 'not being read says nothing about writing');
  x.read = rd;
  x.readOnly = true;
  const ro = await joined(b, x);
  await no(J.add_entry(ro, EDITOR, 'x', 'y'), 'read-only');
  x.readOnly = false; x.down = new Error('no drive');
  await ws.refresh();
  const n = x.writes.length;
  await no(J.add_entry(ws, EDITOR, 'x', 'y'), 'unavailable');
  await assert.rejects(ws.changeJournal('gone', (j) => j), code('folder'));
  assert.deepEqual([b.writes, x.writes.length], [[], n]);
});

/* ---------- a task that goes to another folder ---------- */

const SECRET = file([entry('s1', { text: 'SECRET words' })], [line('list', 'SECRET list', 'SECRET other'), line('title', 'SECRET title', 'X')]);
const all = (s) => Object.values(s.files).map((f) => f.text).join('\n');

test('out of a restricted folder it is asked what becomes of the journal, with what it holds; until then nothing is written', async () => {
  const b = base(), x = board({ [JP('x')]: SECRET }), ws = await joined(b, x);
  const ask = (move, journal) => assert.rejects(V.save_task(ws, EDITOR, 'x', { folder: '', links: [], move, journal }), (e) => {
    assert.deepEqual([e.name, e.move], ['Moving', { from: 'board', to: '', journal: { entries: 1, changes: 2 } }]);
    assert.match(e.message, /Its journal has 1 written entry and 2 noted changes: .*without it, the journal is lost\.$/);
    return true;
  });
  await ask(); await ask(''); await ask('', 'yes'); await ask('', true); await ask(undefined, 'with');
  assert.deepEqual([b.writes, x.writes], [[], []]);
});

test('without the journal: only that it came from another folder, not what the save changed; the old one is gone', async () => {
  for (const to of ['', 'hr']) {
    const b = base(), x = board({ [JP('x')]: SECRET }), h = hr(), ws = await joined(b, x, h), s = to ? h : b;
    await V.save_task(ws, EDITOR, 'x', { folder: to, links: [], title: 'Public', move: to, journal: 'without' });
    assert.deepEqual(read(s, 'x'), { entries: [], changes: [{ at: NOW, by: '2', by_name: 'JPM', field: 'folder', from: '', to: '' }] });
    assert.deepEqual([x.text(JP('x')), where(ws, 'x'), ws.model.problems], [undefined, to, []]);
    assert.doesNotMatch(all(s), /SECRET|Board/);
  }
});

test('with the journal: it goes whole, with what the save changed, and the old one is gone', async () => {
  for (const to of ['', 'hr']) {
    const b = base(), x = board({ [JP('x')]: SECRET }), h = hr(), ws = await joined(b, x, h), s = to ? h : b;
    await V.save_task(ws, EDITOR, 'x', { list: to ? 'h1' : '1', links: [], title: 'Public', move: to, journal: 'with' });
    assert.deepEqual(short(read(s, 'x')), ['SECRET words', 'list|SECRET list|SECRET other', 'title|SECRET title|X', 'folder||', 'title|X|Public', 'list||Work', 'links|task:a|']);
    assert.deepEqual([x.text(JP('x')), ws.model.problems], [undefined, []]);
    assert.ok(s.writes.indexOf(T('x')) < s.writes.indexOf(JP('x')) && x.writes.indexOf('-' + T('x')) < x.writes.indexOf('-' + JP('x')), 'the task first');
  }
});

test('out of the base it always goes along, and it is said; without a journal nothing is asked, and nothing old is noted', async () => {
  const b = base({ [JP('a')]: file([entry('e')]) }), x = board(), ws = await joined(b, x);
  await no(V.save_task(ws, EDITOR, 'a', { list: 'b1' }), 'Moving', /Its journal goes with it\.$/);
  await V.save_task(ws, EDITOR, 'a', { list: 'b1', move: 'board', journal: 'without' });
  assert.deepEqual([short(read(x, 'a')), b.text(JP('a'))], [['Text e', 'folder||', 'list|Work|Board'], undefined]);
  await assert.rejects(V.save_task(ws, EDITOR, 'x', { folder: '', links: [] }), (e) => { assert.equal('journal' in e.move, false); assert.doesNotMatch(e.message, /journal/); return e.name === 'Moving'; });
  await V.save_task(ws, EDITOR, 'x', { folder: '', links: [], title: 'Now public', move: '' });
  assert.deepEqual(short(read(b, 'x')), ['folder||']);
});

test('a journal that is not understood, here or there, holds the task back, and so does one nobody spoke of', async () => {
  for (const [bx, bb] of [['schema = 9\n', null], [SECRET, 'not TOML']]) {
    const b = base(bb ? { [JP('x')]: bb } : {}), x = board({ [JP('x')]: bx }), ws = await joined(b, x);
    for (const journal of ['with', 'without']) await assert.rejects(V.save_task(ws, EDITOR, 'x', { folder: '', links: [], move: '', journal }), /journal/);
    assert.deepEqual([b.writes, x.writes], [[], []]);
  }
  const b = base({ 'tasks/journal': 'x' }), x = board({ [JP('x')]: SECRET }), ws = await joined(b, x), data = Object.assign({}, ws.model.task.get('x'), { list: null, links: [] });
  await no(V.save_task(ws, EDITOR, 'x', { folder: '', links: [], move: '', journal: 'with' }), 'blocked', /is a file, not a folder/);
  delete b.files['tasks/journal']; await ws.refresh();
  const same = Object.assign({}, ws.model.task.get('x'), { list: null, links: [] });
  for (const journal of [undefined, 'none', 'WITH', null]) await no(ws.move({ id: 'x', from: 'board', to: '', data: same, journal }), 'folder', /not said whether it goes/);
  assert.deepEqual([b.writes, x.writes], [[], []]);
  // the workspace says no more than it may, whatever it is given to note
  const c = base(), y = board({ [JP('x')]: SECRET }), w2 = await joined(c, y);
  await w2.move({ id: 'x', from: 'board', to: '', data, journal: 'without', note: () => [line('title', 'SECRET', 'SECRET'), line('folder', 'SECRET', 'SECRET')] });
  assert.deepEqual([short(read(c, 'x')), y.text(JP('x'))], [['folder||'], undefined]);
  await no(w2.save([{ kind: 'journal', id: 'x', data: { entries: [], changes: [] } }]), 'folder');
});

// Every operation of the two storages of a move, failing before or after its work, once or from then on.
// @relation(TSK-0013, scope=function)
test('a move cut at any step: no line is lost, nothing goes that was not to go, and what is left is said', async () => {
  let steps = 0; const seen = new Set();
  for (const [from, to, journal] of [['', 'board', undefined], ['board', '', 'with'], ['board', '', 'without'], ['board', 'hr', 'with'], ['board', 'hr', 'without']]) for (const late of [false, true]) for (const forever of [false, true]) {
    for (let n = 1; ; n++) {
      const id = from ? 'x' : 'a', b = base(from ? {} : { [JP('a')]: SECRET }), x = board(from ? { [JP('x')]: SECRET } : {}), h = hr(), ws = await joined(b, x, h), by = { '': b, board: x, hr: h };
      let count = 0, on = true, error = null;
      for (const s of [b, x, h]) for (const op of ['read', 'write', 'remove', 'list']) {
        const f = s[op];
        s[op] = async (...args) => {
          const bad = on && (++count === n || (forever && count > n));
          if (bad && !late) throw new Error('cut');
          const r = await f.call(s, ...args);
          if (bad) throw new Error('cut after');
          return r;
        };
      }
      const data = Object.assign({}, ws.model.task.get(id), { title: 'Moved', list: null, links: [] });
      try { await ws.move({ id, from, to, data, journal, note: (p, q) => [line('folder'), line('title', p.title, q.title)] }); } catch (e) { error = e; }
      on = false;
      const what = [from, to, journal, n, late, forever, error && error.code + ' ' + error.message].join(' '), there = read(by[to], id), here = read(by[from], id);
      const secret = (j) => !!j && short(j).some((t) => /SECRET/.test(t));
      if (journal === 'without') assert.ok(!/SECRET/.test(all(by[to])), 'gone where it should not: ' + what);
      else assert.ok(secret(here) || secret(there), 'lost: ' + what);
      const gone = !by[from].text(T(id));
      if (!gone) assert.ok(secret(here), 'the journal went and the task stayed: ' + what);
      if (!error) assert.equal(here, null, what);
      if (gone && here) assert.ok(['journal', 'partial'].includes(error.code), what);
      if (error && error.code === 'journal') { assert.match(error.message, /its journal could not be .*tasks\/journal\/.*may still be there/s); assert.equal(where(ws, id), to, what); }
      // what was not noted waits, and is written once the folder answers
      if (gone && (!error || error.code === 'journal')) { await ws.refresh(); assert.equal(short(read(by[to], id)).filter((t) => /^(folder|title.*Moved)/.test(t)).length, journal === 'without' ? 1 : 2, what); assert.equal(ws.unnoted.size, 0, what); }
      seen.add(error ? error.code : 'done');
      if (count < n) { assert.equal(error, null, what); steps += n; break; }
      assert.ok(n < 80);
    }
  }
  assert.ok(steps > 100, String(steps));
  for (const c of ['done', 'write', 'journal', 'partial']) assert.ok(seen.has(c), c + ' in ' + [...seen]);
});

// @relation(ALR-0014, scope=function)
test('a journal that could not follow is said, also with the calendar; it is found again under Problems', async () => {
  const b = base(), x = board({ [JP('x')]: SECRET, 'tasks/calendar.ics': 'BEGIN:VCALENDAR\r\nPRODID:-//TABS//x\r\nBEGIN:VEVENT\r\nUID:x@tabs\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n' }), ws = await joined(b, x);
  x.fail = (p) => (/journal|calendar/.test(p) ? new Error('in use') : null);
  await no(V.save_task(ws, EDITOR, 'x', { folder: '', links: [], move: '', journal: 'without' }), 'JournalLeft', /^'X' was moved, but its journal could not be removed from where it was: .*in use\. Board: tasks\/journal\/x\.toml may still be there/);
  assert.equal(where(ws, 'x'), '');
  assert.match(ws.model.problems.map((p) => p.file + ' ' + p.message).join('\n'), /^Board: tasks\/journal\/x\.toml is the journal of a task that is in the base folder/m);
});

test('a journal changed, or come, while the task was being moved is left where it is and said', async () => {
  for (const [before, journal, re] of [[SECRET, 'with', /changed while/], [SECRET, 'without', /changed while/], [null, undefined, /it came while/]]) {
    const b = base(), x = board(before ? { [JP('x')]: before } : {}), ws = await joined(b, x), write = b.write;
    const late = file([entry('late', { text: 'LATE' })]);
    // after the workspace looked, before it takes it: for the first two, between its reading and its removal
    b.write = async function (p, t) { const r = await write.call(this, p, t); if (p === (before && journal === 'with' ? JP('x') : T('x'))) x.files[JP('x')] = { text: late, lastModified: 77 }; return r; };
    if (journal === 'without') { b.write = write; const rd = x.read; let k = 0; x.read = async function (p, m) { const r = await rd.call(this, p, m); if (p === JP('x') && ++k === 3) x.files[p] = { text: late, lastModified: 77 }; return r; }; }
    await no(V.save_task(ws, EDITOR, 'x', { folder: '', links: [], move: '', journal }), 'JournalLeft', re);
    assert.equal(x.text(JP('x')), late, String(journal));
    assert.doesNotMatch(all(b), /LATE/);
  }
});

test('the folder read again while the person is asked: the move is not made from what they were not told', async () => {
  const b = base(), x = board(), ws = await joined(b, x), rd = ws.journal;
  ws.journal = async function (...a) { const j = await rd.apply(ws, a); x.files[T('x')] = { text: task('Theirs'), lastModified: 99 }; await ws.refresh(); return j; };
  await no(V.move_to_folder(ws, EDITOR, 'x', '', null, ''), 'stale');
  assert.deepEqual([b.writes, x.writes], [[], []]);
});

/* ---------- copies and deletions ---------- */

// @relation(STO-0050, scope=function)
test('a copy removed: its journal is joined to that of the task, each entry and change once', async () => {
  const same = task('X', 'list = "b1"\nassignee = "1"\nlinks = ["task:a"]\n'), e = entry('e'), c = line('title', 'x', 'y');
  const b = base({ [T('x')]: same.replace('list = "b1"\n', ''), [JP('x')]: file([e, entry('copy', { text: 'Text of the copy' })], [c, line('due', '', '2027-01-01')]) }), x = board({ [T('x')]: same, [JP('x')]: file([e], [c]) }), ws = await joined(b, x);
  await V.remove_copy(ws, EDITOR, 'x', '');
  assert.deepEqual([short(read(x, 'x')).sort(), b.text(JP('x')), ws.model.problems], [['Text e', 'Text of the copy', 'due||2027-01-01', 'title|x|y'], undefined, []]);
});

// @relation(STO-0050, scope=function)
test('a copy in a restricted folder removed: it is asked, as when a task leaves it', async () => {
  for (const journal of ['with', 'without', undefined]) {
    const x = board({ [T('x')]: task('X'), [JP('x')]: SECRET }), h = hr({ [T('x')]: task('X'), [JP('x')]: SECRET }), ws = await joined(base(), x, h);
    const own = where(ws, 'x'), copy = own === 'hr' ? 'board' : 'hr', kept = own === 'hr' ? h : x, other = own === 'hr' ? x : h;
    delete kept.files[JP('x')];
    const run = V.remove_copy(ws, EDITOR, 'x', copy, undefined, journal);
    if (!journal) {
      await assert.rejects(run, (e) => { assert.deepEqual([e.name, e.move], ['Moving', { from: copy, to: own, journal: { entries: 1, changes: 2 }, copy: true }]); return true; });
      assert.deepEqual([kept.writes, other.writes], [[], []]);
      await no(ws.save([{ kind: 'task', id: 'x', folder: copy, remove: true }]), 'folder', /not said whether/);
      assert.deepEqual(other.writes, []);
      continue;
    }
    await run;
    assert.deepEqual([other.text(T('x')), other.text(JP('x')), !!read(kept, 'x')], [undefined, undefined, journal === 'with']);
  }
  const x = board({ [T('x')]: task('X') }), b = base({ [T('x')]: task('X'), [JP('x')]: 'not TOML' }), ws = await joined(b, x);
  await no(V.remove_copy(ws, EDITOR, 'x', ''), 'Unreadable', /can't be read/);
  assert.deepEqual(b.writes, []);
});

test('a task deleted: its journal goes after it, whatever it holds; one that can\'t be removed is said, and found', async () => {
  const w = await world({ [JP('a')]: SECRET, [JP('b')]: 'not TOML', [JP('c')]: SECRET }, { a: '', b: '', c: '', d: '', e: 'links = ["task:d"]\n' });
  await V.delete_task(w.repo, EDITOR, 'a'); await V.delete_task(w.repo, EDITOR, 'b');
  assert.deepEqual([w.writes, w.repo.model.problems], [['-' + T('a'), '-' + JP('a'), '-' + T('b'), '-' + JP('b')], []]);
  await no(V.delete_task(w.repo, EDITOR, 'd'), 'InUse');
  w.storage.fail = (p) => /journal/.test(p);
  await no(V.delete_task(w.repo, EDITOR, 'c'), 'JournalLeft', /^'Task c' was deleted, but its journal was not: tasks\/journal\/c\.toml could not be removed: disk full\. Delete that file/);
  assert.deepEqual([w.repo.model.task.has('c'), w.repo.model.problems.map((p) => p.file)], [false, [JP('c')]]);
  await assert.rejects(w.repo.removeJournal('d'), code('folder'), 'of a task that is here');
  const b = base(), x = board({ [JP('x')]: SECRET }), ws = await joined(b, x);
  await V.delete_task(ws, EDITOR, 'x');
  assert.deepEqual([x.text(JP('x')), ws.model.problems, b.writes], [undefined, [], []]);
  await assert.rejects(ws.removeJournal('x'), code('folder'), 'which folder was not said');
});

/* ---------- lines that wait, in a restricted folder ---------- */

// @relation(TSK-0018, scope=function)
test('lines that wait for a journal of a restricted folder survive its readings, and are written once it can be', async () => {
  const b = base(), x = board(), ws = await joined(b, x);
  x.fail = (p) => (/journal/.test(p) ? new Error('in use') : null);
  await V.save_task(ws, EDITOR, 'x', { title: 'One' });
  assert.deepEqual([...ws.unnoted].map(([id, u]) => [id, u.lines.length, u.folder]), [['x', 1, 'board']]);
  x.files[T('x')].lastModified = 1; await ws.refresh();
  x.down = new Error('no drive'); await ws.refresh();
  x.down = null; await ws.retry('board'); await ws.load();
  assert.equal(ws.unnoted.get('x').lines.length, 1);
  assert.equal((await ws.journal('x')).waiting.length, 1);
  // asked about as part of the journal, though no file holds it yet
  await assert.rejects(V.move_to_folder(ws, EDITOR, 'x', '', null), (e) => { assert.deepEqual(e.move.journal, { entries: 0, changes: 1 }); return true; });
  await no(ws.move({ id: 'x', from: 'board', to: '', data: Object.assign({}, ws.model.task.get('x'), { list: null, links: [] }) }), 'folder', /not said whether/);
  // a folder that can't be read is not written either
  x.fail = null; x.down = new Error('no drive'); await ws.refresh();
  assert.equal(read(x, 'x'), null);
  x.down = null; await ws.refresh();
  assert.deepEqual([short(read(x, 'x')), ws.unnoted.size, b.writes], [['title|X|One'], 0, []]);
  x.fail = (p) => (/journal/.test(p) ? new Error('in use') : null);
  await V.save_task(ws, EDITOR, 'x', { title: 'Two' });
  await no(V.delete_task(ws, EDITOR, 'x'), 'JournalLeft');
  assert.equal(ws.unnoted.size, 0);
});

// @relation(TSK-0018, scope=function)
test('a move whose note throws is done, and the reason is kept', async () => {
  const b = base(), ws = await joined(b, board());
  await ws.move({ id: 'a', from: '', to: 'board', data: Object.assign({}, ws.model.task.get('a'), { list: null }), note: () => { throw new Error('a defect'); } });
  assert.deepEqual([where(ws, 'a'), ws.unnoted.get('a')], ['board', { lines: [], why: 'a defect', folder: 'board' }]);
});

// @relation(TSK-0018, scope=function)
test('lines that wait go with the task or are dropped, as was chosen', async () => {
  for (const journal of ['with', 'without']) {
    const b = base(), x = board(), ws = await joined(b, x);
    x.fail = (p) => (/journal/.test(p) ? new Error('in use') : null);
    await V.save_task(ws, EDITOR, 'x', { title: 'One', links: [] });
    await V.move_to_folder(ws, EDITOR, 'x', '', null, '', undefined, journal);
    assert.equal(ws.unnoted.size, 0);
    assert.deepEqual(short(read(b, 'x')), journal === 'with' ? ['title|X|One', 'links|task:a|', 'folder||', 'list||'] : ['folder||']);
    x.fail = null; await ws.refresh();
    assert.deepEqual([x.text(JP('x')), ws.unnoted.size], [undefined, 0]);
  }
});

// @relation(TSK-0018, scope=function)
// @relation(STO-0057, scope=function)
test('a reading that ends when nobody waits for it writes nothing', async () => {
  const b = base(), x = board(), ws = await joined(b, x), ls = x.list;
  x.fail = (p) => (/journal/.test(p) ? new Error('in use') : null);
  await V.save_task(ws, EDITOR, 'x', { title: 'One' });
  x.fail = null; ws.limit = 5;
  x.list = async (d) => { await new Promise((r) => setTimeout(r, 15)); return ls(d); };
  await ws.refresh();
  assert.equal(ws.folders()[0].state, 'unavailable');
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(read(x, 'x'), null);
  x.list = ls; ws.limit = 30000; await ws.refresh();
  assert.deepEqual([short(read(x, 'x')), ws.unnoted.size], [['title|X|One'], 0]);
});

// @relation(TSK-0018, scope=function)
test('lines that were written although the write failed are there once, also after the task moved', async () => {
  const b = base(), x = board(), ws = await joined(b, x), write = x.write;
  x.write = async (p, t) => { const r = await write(p, t); if (/journal/.test(p)) throw new Error('cut after'); return r; };
  await V.save_task(ws, EDITOR, 'x', { title: 'One', links: [] });
  await V.move_to_folder(ws, EDITOR, 'x', '', null, '', undefined, 'with');
  assert.deepEqual(short(read(b, 'x')), ['title|X|One', 'links|task:a|', 'folder||', 'list||']);
});

// @relation(STO-0050, scope=function)
test('a copy removed whose task has a journal, and lines that wait: all is there once; one that stays is said', async () => {
  const make = async () => {
    const b = base({ [T('x')]: task('X'), [JP('x')]: file([entry('of-copy')]) }), x = board({ [JP('x')]: file([entry('of-task')]) }), ws = await joined(b, x);
    return { b, x, ws, remove: () => ws.save([{ kind: 'task', id: 'x', folder: '', remove: true }]) };
  };
  const p = await make();
  p.x.fail = (f) => (/journal/.test(f) ? new Error('in use') : null);
  await V.save_task(p.ws, EDITOR, 'x', { title: 'One' });
  p.x.fail = null;
  await p.remove();
  assert.deepEqual([short(read(p.x, 'x')), read(p.b, 'x'), p.ws.unnoted.size], [['Text of-copy', 'Text of-task', 'title|X|One'], null, 0]);
  const q = await make();
  q.b.fail = (f) => (/journal/.test(f) ? new Error('in use') : null);
  await no(q.remove(), 'journal', /tasks\/journal\/x\.toml may still be there/);
  assert.deepEqual([q.b.text(T('x')), short(read(q.b, 'x')), short(read(q.x, 'x'))], [undefined, ['Text of-copy'], ['Text of-copy', 'Text of-task']]);
});

test('a journal that does not read back as it was written: the old one is not removed', async () => {
  const b = base(), x = board({ [JP('x')]: SECRET }), ws = await joined(b, x), write = b.write;
  b.write = (p, t) => write.call(b, p, p === JP('x') ? t.slice(0, 40) : t);
  await no(V.save_task(ws, EDITOR, 'x', { folder: '', links: [], move: '', journal: 'with' }), 'JournalLeft', /does not read back/);
  assert.equal(x.text(JP('x')), SECRET);
});
