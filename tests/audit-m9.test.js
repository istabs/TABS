// The findings of the M9 audit in the workspace and the services (documentation/M9 Audit.md), by number. Those of the pages,
// the shell and the alerts are in ui-folders-pages, shell-folders, alerts, ui-folders and ics.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Workspace, labelFor } = require('../app/js/workspace.js');
const A = require('../app/js/services/alerts.js');
const V = require('../app/js/services/tasks.js');
const F = require('../app/js/ui/forms.js');
const { base, board, hr, watched, task, lists, T, joined } = require('./folders.js');

const actor = { person: '1', role: 'admin' };

// @relation(ALR-0011, scope=function)
// @relation(ALR-0013, scope=function)
test('8: the calendar of a restricted folder waits for the reminder defaults of the base', async () => {
  const b = base(), x = board({ [T('x')]: task('X', 'due = 2027-01-08\n') }), ws = await joined(b, x);
  assert.equal((await A.save_calendar(ws, actor, 'events', 'board')).written, true);
  await b.outside('tasks/tasks.toml', 'broken = \n');
  await assert.rejects(A.save_calendar(ws, actor, 'events', 'board'), /can't be saved.*tasks\/tasks\.toml/s);
});

// @relation(ALR-0014, scope=function)
test('12: a calendar cut short that has the task is said, and the task stays moved', async () => {
  const b = base({ [T('m')]: task('M', 'due = 2027-01-08\n') }), x = board(), ws = await joined(b, x);
  await A.save_calendar(ws, actor, 'events', '');
  const cut = b.text('tasks/calendar.ics').replace(/END:VEVENT[\s\S]*$/, '');
  await b.outside('tasks/calendar.ics', cut);
  await assert.rejects(V.move_to_folder(ws, actor, 'm', 'board', null, 'board'), (e) => e.name === 'CalendarLeft' && /cut short/.test(e.message));
  assert.ok(x.text(T('m')) && !b.text(T('m'))); assert.equal(b.text('tasks/calendar.ics'), cut);
});

// @relation(STO-0049, scope=function)
test('16: a move taken back leaves an empty folder open, not lost', async () => {
  const b = base({ [T('m')]: task('M') }), e = watched({}, 'New'), ws = await joined(b, e);
  b.fail = (p) => (p === T('m') ? new Error('in use') : null);
  await assert.rejects(V.move_to_folder(ws, actor, 'm', 'new', null, 'new'), /could not be removed/);
  assert.ok(b.text(T('m')) && !e.text(T('m')));
  await ws.refresh();
  assert.deepEqual(ws.folders().map((f) => [f.state, f.files]), [['open', 0]]);
});

// @relation(LNK-0005, scope=function)
// @relation(STO-0050, scope=function)
test('17: the copy that tasks of its folder link to is not removed: who reads them would be left without the task', async () => {
  const b = base({ [T('m')]: task('M'), [T('n')]: task('N', 'links = ["task:m"]\n') }), x = board({ [T('m')]: task('M') }), ws = await joined(b, x);
  await assert.rejects(V.remove_copy(ws, actor, 'm', ''), (e) => e.name === 'InUse' && e.blockers.map((t) => t.id).join() === 'n');
  assert.ok(b.text(T('m')));
  await V.save_task(ws, actor, 'n', { links: [] });
  await V.remove_copy(ws, actor, 'm', '');
  assert.equal(b.text(T('m')), undefined);
  // a link from the folder that keeps the task is no reason
  const c = base({ [T('m')]: task('M') }), y = board({ [T('m')]: task('M'), [T('n')]: task('N', 'links = ["task:m"]\n') }), w = await joined(c, y);
  await V.remove_copy(w, actor, 'm', ''); assert.equal(c.text(T('m')), undefined);
  // nor is a link in the folder of the copy when the task is in the base, which everybody has: a model made by hand, for
  // of the two the base never has the task
  const at = w.model; at.folderOf.task.set('m', ''); at.twins.set('m', [{ folder: 'board', path: 'x', data: at.task.get('m'), whole: true }]);
  const calls = [], fake = Object.assign(Object.create(w), { refresh: async () => {}, save: async (c2) => { calls.push(c2); }, saveCalendar: async () => {} });
  Object.defineProperty(fake, 'model', { value: at });
  await V.remove_copy(fake, actor, 'm', 'board'); assert.equal(calls.length, 1);
});

// @relation(STO-0050, scope=function)
test('18: of two restricted folders without lists every device shows the same copy, whatever the names and the order', async () => {
  const one = { [T('m')]: task('One'), [T('p')]: task('P') }, two = { [T('m')]: task('Two'), [T('q')]: task('Q') }, shown = new Set();
  for (const [p, q] of [['Aa', 'Bb'], ['Bb', 'Aa'], ['Same', 'Same']]) for (const turn of [false, true]) {
    const l = [['k1', p, one], ['k2', q, two]]; if (turn) l.reverse();
    const ws = new Workspace(base()); await ws.load();
    for (const [key, name, files] of l) await ws.attach({ key, name, storage: watched(files, name) });
    shown.add(ws.model.task.get('m').title);
  }
  assert.deepEqual([...shown], ['One']);
});

// @relation(STO-0048, scope=function)
test('20: folders whose names differ only in what nobody sees are told apart; none looks like the data folder', () => {
  for (const c of ['\u200b', '\u00ad', '\u2060', '\u2063', '\u034f', '\ufe0f', '\u180e', '\u{e0020}', '\u115f', '\u3164', '\u2800', '\u00a0']) {
    for (const name of ['HR' + c, c + 'HR'].concat(/[\u115f\u3164\u2800\u00a0]/.test(c) ? [] : ['H' + c + 'R'])) assert.equal(labelFor(name, [{ label: 'HR' }]), 'HR (2)', escape(name));
    assert.equal(labelFor(c, []), 'folder', escape(c));
  }
  assert.equal(labelFor('data Folder', []), 'data Folder (2)');
  assert.equal(labelFor('Direção 📁', []), 'Direção 📁');
});

// @relation(STO-0049, scope=function)
test('22: both errors a browser may give for a folder that can only be read mark it so; others do not', async () => {
  for (const [name, state] of [['NotAllowedError', 'read-only'], ['NoModificationAllowedError', 'read-only'], ['InvalidStateError', 'open'], ['QuotaExceededError', 'open']]) {
    const x = board(), ws = await joined(base(), x);
    x.fail = () => Object.assign(new Error('no'), { name });
    await assert.rejects(V.save_task(ws, actor, 'x', { title: 'new' }));
    assert.equal(ws.folders()[0].state, state, name);
  }
});

// @relation(UI-0032, scope=function)
// @relation(SEC-0008, scope=function)
test('1: a choice put back in a form that no longer offers it stays the choice', () => {
  const made = [], el = { name: 'list', tagName: 'SELECT', type: 'select-one', options: [{ value: '' }, { value: 'in:' }], ownerDocument: { createElement: () => ({}) }, appendChild(o) { made.push(o); this.options.push(o); } };
  let now = ''; Object.defineProperty(el, 'value', { get: () => now, set: (v) => { now = el.options.some((o) => o.value === v) ? v : ''; } });
  F.putBack({ elements: [el] }, { list: 'in:board' });
  assert.equal(el.value, 'in:board'); assert.equal(made.length, 1);
  F.putBack({ elements: [el] }, { list: 'in:' }); assert.deepEqual([el.value, made.length], ['in:', 1]);
});
