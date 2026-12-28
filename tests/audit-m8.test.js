// The findings of the M8 audit (documentation/M8 Audit.md) in the format, the repository, the services and the domain:
// each test failed on version 0.3.0. Those of the shell, the alerts, the worker and the server are in their own files.
const test = require('node:test');
const assert = require('node:assert/strict');
const IO = require('../app/js/toml-io.js');
const T = require('../app/js/services/tasks.js');
const L = require('../app/js/services/lists.js');
const P = require('../app/js/services/people.js');
const V = require('../app/js/services/alerts.js');
const SET = require('../app/js/services/settings.js');
const B = require('../app/js/domain/tasks/board.js');
const A = require('../app/js/domain/tasks/alerts-plan.js');
const F = require('../app/js/domain/tasks/filters.js');
const I = require('../app/js/domain/tasks/ics.js');
const W = require('../app/js/ui/who.js');
const X = require('./example.js');
const { MemoryStorage } = require('../app/js/storage.js');
const { Repo } = require('../app/js/repo.js');
const { world, forcing, refused, code, ADMIN, EDITOR } = require('./services.js');

const TASK = 'tasks/items/5.toml';

// ---- 1: a text of the application taken for the marks of a merge
// @relation(SYN-0002, scope=function)
// @relation(STO-0015, scope=function)
test('U+2028, U+2029 and U+0085 begin no line of a file: a text with one before seven < or > is saved and read back', async () => {
  for (const sep of ['\u2028', '\u2029', '\u0085', '\u000b', '\u000c', '\r']) for (const mark of ['<<<<<<< HEAD', '>>>>>>> x', '<<<<<<<']) {
    const text = 'a' + sep + mark + sep + 'b';
    const w = await world({}, { 5: '' }), why = JSON.stringify(text);
    await T.save_task(w.repo, EDITOR, '5', { title: 'a' + sep.replace(/[\r\v\f]/, '\u2028') + mark, notes: text, checklist: [{ text: 'l\u2028' + mark }] });
    assert.equal(w.repo.model.problems.length, 0, why);
    assert.equal(w.repo.model.task.get('5').notes, sep === '\r' ? text.replace(/\r/g, '\n') : text, why);
    await P.save_person(w.repo, EDITOR, '2', { ref: 'JPM', name: 'J\u2029' + mark });
    assert.equal(w.repo.model.people.length, 4, why);
    await SET.save_settings(w.repo, ADMIN, { organisation: 'O\u2028' + mark });
    assert.equal(W.roleOf(w.repo.model, '1'), 'admin', why);
    const again = new Repo(w.storage); await again.load();
    assert.deepEqual(again.model.problems, []);
    assert.equal(again.model.task.get('5').title, w.repo.model.task.get('5').title);
  }
});
// @relation(SYN-0002, scope=function)
test('the marks git writes are still seen: at the start, after a line feed, with Windows line ends, alone on a line', () => {
  for (const text of ['<<<<<<< HEAD\nschema = 1\n', 'schema = 1\n<<<<<<<\n', 'schema = 1\r\n>>>>>>> b\r\ntitle = "x"\r\n', 'schema = 1\ntitle = "x"\n>>>>>>>']) {
    assert.match(IO.parseFile(TASK, text).problems[0].message, /marks of a git merge/, JSON.stringify(text));
  }
});

// ---- 2 and 5: what the page showed
const REPEATS = 'due = 2027-01-05\nrepeat = { every = 3, unit = "days" }\n\n[[checklist]]\nid = "a"\ntext = "x"\n';
// @relation(STO-0047, scope=function)
// @relation(TSK-0011, scope=function)
// @relation(BRD-0003, scope=function)
test('an action on a task that changed since the page showed it is refused, whichever it is, and nothing is written', async () => {
  const w = await world({}, { 5: REPEATS }), seen = w.repo.seen('task', '5');
  await T.complete_task(w.repo, ADMIN, '5'); // as a colleague would, read again since
  const now = w.text('5'), before = w.writes.length;
  const actions = [
    () => T.complete_task(w.repo, EDITOR, '5', seen), () => T.check_item(w.repo, EDITOR, '5', 'a', true, seen),
    () => T.move_task(w.repo, EDITOR, '5', 'doing', null, seen), () => T.move_to_day(w.repo, EDITOR, '5', '2027-01-20', seen),
    () => T.delete_task(w.repo, EDITOR, '5', seen), () => T.complete_task(forcing(w.repo), EDITOR, '5', seen)
  ];
  for (const f of actions) await assert.rejects(f(), refused('Changed', /'Task 5' was changed since this page showed it, so nothing was done/), String(f));
  assert.equal(w.text('5'), now);
  assert.equal(w.writes.length, before);
  await T.complete_task(w.repo, EDITOR, '5', w.repo.seen('task', '5'));
  assert.equal(w.repo.model.task.get('5').completions.length, 2, 'as shown: done');
});
test('reopening, too; and a task deleted meanwhile is said to be gone', async () => {
  const w = await world({}, { 5: 'status = "done"\ndone_at = 2027-01-04T10:00:00Z\n' }), seen = w.repo.seen('task', '5');
  await T.save_task(w.repo, ADMIN, '5', { notes: 'n' });
  await assert.rejects(T.reopen_task(w.repo, EDITOR, '5', seen), refused('Changed'));
  await T.delete_task(w.repo, EDITOR, '5');
  await assert.rejects(T.reopen_task(w.repo, EDITOR, '5', seen), refused('NotFound'));
});
// @relation(STO-0047, scope=function)
// @relation(STO-0030, scope=function)
test('a delete reads the folder again and is refused over a change made elsewhere: a task, a list, a person, a title', async () => {
  const w = await world({}, { 5: '' });
  const cases = [
    ['task', '5', TASK, () => T.delete_task(w.repo, EDITOR, '5', w.shown), (t) => t + 'notes = "a colleague\'s"\n'],
    ['lists', null, 'tasks/tasks.toml', () => L.delete_list(w.repo, ADMIN, '2', w.shown), (t) => t.replace('Home', 'House')],
    ['people', null, 'people.toml', () => P.delete_person(w.repo, ADMIN, '4', w.shown), (t) => t.replace('ANA', 'ANB')],
    ['people', null, 'people.toml', () => P.delete_title(w.repo, ADMIN, '2', w.shown), (t) => t.replace('"Dr."', '"Doctor"')]
  ];
  for (const [kind, id, path, del, change] of cases) {
    w.shown = w.repo.seen(kind, id);
    const text = change(w.shown);
    await w.outside(path, text);
    await assert.rejects(del(), refused('Changed'), path);
    assert.equal(w.storage.files[path].text, text, path);
    w.shown = w.repo.seen(kind, id);
    await del();
    assert.notEqual((w.storage.files[path] || {}).text, text, path + ': as shown, it is deleted');
  }
});

// ---- 6: the calendar of the folder
// @relation(ALR-0011, scope=function)
test('the calendar is made from the folder as it is now, and not while a task file is not understood', async () => {
  const w = await world({}, { 5: 'due = 2027-01-08\n' });
  await w.outside('tasks/items/6.toml', 'schema = 1\ntitle = "Of a colleague"\ndue = 2027-01-09\n');
  assert.deepEqual(await V.save_calendar(w.repo, EDITOR, 'events'), { written: true });
  const text = w.storage.files['tasks/calendar.ics'].text;
  assert.match(text, /UID:6@tabs/);
  for (const bad of ['schema = 2\ntitle = "x"\n', '<<<<<<< HEAD\nschema = 1\n']) {
    await w.outside('tasks/items/6.toml', bad);
    await assert.rejects(V.save_calendar(w.repo, EDITOR, 'events'), refused('Unreadable', /tasks\/items\/6\.toml/));
    assert.equal(w.storage.files['tasks/calendar.ics'].text, text);
  }
  await w.outside('tasks/items/6.toml', 'schema = 1\ntitle = "x"\ndue = 2027-01-09\n');
  await w.outside('tasks/items/6 (conflicted copy).toml', 'schema = 1\ntitle = "x"\n');
  await V.save_calendar(w.repo, EDITOR, 'events'); // the task it copies is there
});

// ---- 25: "Overwrite" where the folder has other capitals now
// @relation(STO-0042, scope=function)
test('a task is not written again into a new tasks/ beside Tasks/, asked or not', async () => {
  const w = await world({}, { 5: '' });
  for (const p of Object.keys(w.storage.files)) if (p.startsWith('tasks/')) { w.storage.files[p.replace('tasks/', 'Tasks/')] = w.storage.files[p]; delete w.storage.files[p]; }
  await assert.rejects(T.save_task(forcing(w.repo), EDITOR, '5', { title: 'y' }), code('blocked'));
  assert.deepEqual(Object.keys(w.storage.files).filter((p) => p.startsWith('tasks/')), []);
});

// ---- 26: a new task is last
// @relation(TSK-0010, scope=function)
// @relation(BRD-0001, scope=function)
test('a new task is last in its column, also after tasks without a position whose ids sort after it', async () => {
  const w = await world({}, { alpha: '', zeta: 'created_at = 2027-01-01T10:00:00Z\n', zz: 'position = 5\n' });
  const t = await T.save_task(w.repo, EDITOR, null, { title: 'new' });
  assert.deepEqual(B.columns(w.repo.model.tasks)[0].tasks.map((x) => x.id), ['zz', 'alpha', 'zeta', t.id]);
});

// ---- 27, 42: the problems of a file
// @relation(STO-0014, scope=function)
test('one file lists at most 100 warnings, whoever finds them, and a place of a sane length', async () => {
  const tags = Array.from({ length: 150 }, (_, i) => '"' + 'x'.repeat(60) + i + '"').concat(Array.from({ length: 150 }, (_, i) => '"t' + i + '", "T' + i + '"'));
  const w = await world({}, { 5: 'tags = [' + tags + ']\n' });
  const list = w.repo.model.problems.filter((p) => p.file === TASK);
  assert.equal(list.length, 101);
  assert.match(list[100].message, /^has 200 more warnings, not listed$/);
  const long = IO.parseFile(TASK, 'schema = 1\ntitle = "x"\n' + 'k'.repeat(1e5) + ' = 1\n[[checklist]]\nid = "' + 'i'.repeat(1e5) + '"\ntext = "x"\n').problems;
  assert.ok(long.length >= 2);
  for (const p of long) assert.ok(p.where.length <= 130, String(p.where.length));
});

// ---- 28: a key too deep
// @relation(STO-0014, scope=function)
test('a key of thousands of parts is refused before it is read; dots in texts and comments are not counted', () => {
  const deep = Array(5000).fill('a').join('.');
  for (const text of ['schema = 1\n' + deep + ' = 1\n', '[' + deep + ']\n', 'x = { ' + deep + ' = 1 }\n', Array(5000).fill('"a"').join(' . ') + ' = 1\n']) {
    assert.match(IO.parseFile(TASK, text).problems[0].message, /more than 32 parts/, text.slice(0, 30));
  }
  for (const body of ['title = "' + deep + '"', "title = '" + deep + "'", 'title = "x" # ' + deep, 'title = "x"\nnotes = """\n' + deep + '\n"quoted" \\""" ' + deep + '\n"""', "title = 'x'\nnotes = '''\n" + deep + "'''", 'title = "x"\ntags = ["' + deep.slice(0, 40) + '"]']) {
    assert.deepEqual(IO.parseFile(TASK, 'schema = 1\n' + body + '\n').problems.filter((p) => p.level === 'error'), [], body.slice(0, 40));
  }
});

// ---- 22: names of the language
// @relation(ALR-0004, scope=function)
test('a task called constructor reminds like any other', () => {
  const m = X.model([{ id: 'constructor', due: '2027-01-05', reminders: [{ id: 'r', at: '2027-01-05T10:00:00Z', before: null }] }]);
  const plan = A.plan(m, { whose: 'all' }), state = A.newState('2027-01-01T00:00:00Z'), now = '2027-01-05T10:00:01Z';
  assert.equal(A.check(plan, state, now).show.length, 1);
  assert.equal(A.waiting(plan, state, now).length, 1);
  assert.equal(A.waiting(plan, A.dismiss(state, 'constructor', now), now).length, 0);
});

// ---- 23: a fixed moment in the calendar of a repeating task
// @relation(ALR-0005, scope=function)
test('a reminder at a fixed moment of a repeating task is written relative to its date, so that it comes at each', () => {
  const of = (t, kind) => I.calendar(X.model([Object.assign({ id: '5', due: '2027-01-08', reminders: [{ id: 'r', at: '2027-01-07T10:00:00Z', before: null }] }, t)]), { now: '2027-01-05T10:00:00Z', whose: 'all', kind });
  assert.match(of({ repeat: { unit: 'weeks' } }), /TRIGGER:-PT14H/, 'a day is an entry from midnight');
  assert.match(of({ repeat: { unit: 'weeks' }, due_time: '10:00' }), /TRIGGER:-P1D/);
  assert.match(of({}), /TRIGGER;VALUE=DATE-TIME:20270107T100000Z/, 'once: as it is');
});

// ---- 41: a list called none
test('the tasks of a list or a person called "none" can be asked for', async () => {
  const w = await world({ 'tasks/tasks.toml': 'schema = 1\n\n[[lists]]\nid = "none"\nname = "N"\n' }, { 5: 'list = "none"\n', 6: '' });
  assert.deepEqual(F.filter(w.repo.model, { list: 'none' }).map((t) => t.id), ['5']);
  assert.deepEqual(F.filter(w.repo.model, { assignee: 'none' }).map((t) => t.id), ['5', '6']);
});

// ---- 33: the role lookup
// @relation(STO-0007, scope=function)
test('no role for an id that is no person of the folder, nor from a role that is not one of the three', async () => {
  const { repo } = await world();
  const m = Object.assign({}, repo.model, { settings: { roles: Object.assign(Object.create(null), { 1: 'admin', ghost: 'admin', 2: 'owner' }) } });
  assert.equal(W.roleOf(m, '1'), 'admin');
  assert.equal(W.roleOf(m, 'ghost'), null);
  assert.equal(W.roleOf(m, '2'), null);
});

// ---- 34, 35: the public repository, as the owner decided (M10)
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const inRepository = () => require('node:child_process').execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
const inside = fs.existsSync(path.join(ROOT, '.git'));

test('no tracked file has a path of a person\'s computer, and the workspace file is not tracked', { skip: !inside }, () => {
  const tracked = inRepository().filter((f) => fs.existsSync(path.join(ROOT, f)));
  assert.deepEqual(tracked.filter((f) => f.endsWith('.code-workspace')), []);
  assert.deepEqual(tracked.filter((f) => /(\/Users\/|\/home\/|[A-Z]:\\Users\\)[A-Za-z]/.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))), []);
});

test('the copyright holder is named beside the licences', () => {
  for (const f of ['README.md', 'documentation/README.md']) assert.match(fs.readFileSync(path.join(ROOT, f), 'utf8'), /Copyright © 2026 ABS/, f);
  assert.equal(require('../package.json').author, 'ABS');
});
