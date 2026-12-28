// A restricted folder on a share that neither answers nor fails (workspace.js): finding 19 of the M9 audit.
// @relation(STO-0057, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const { Workspace } = require('../app/js/workspace.js');
const io = require('../app/js/toml-io.js');
const { task, T, watched, base, board, hr } = require('./folders.js');
const { code } = require('./services.js');

const LIMIT = 30; // milliseconds, in place of the 30 seconds
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ids = (ws) => ws.model.tasks.map((t) => t.id).sort();
const states = (ws) => ws.folders().map((f) => f.label + ' ' + f.state + (f.reason ? ' ' + f.reason : ''));
const change = (ws, id, more) => ({ kind: 'task', id, data: Object.assign({}, ws.model.task.get(id), more) });
const outside = (s, p, from, to) => s.outside(p, s.text(p).replace(from, to));

// `s.hang()`: from now on a listing of the folder waits; `s.answer()`: those that wait go on, and the next ones do not
// wait; `s.answer(error)`: those that wait fail. `s.asked`: how many were asked for at the top of the folder.
function silent(s) {
  const list = s.list;
  let held = null;
  s.asked = 0;
  s.list = async (d) => {
    if (d === '') s.asked++;
    if (held) { const e = await new Promise((r) => held.push(r)); if (e) throw e; }
    return list(d);
  };
  s.hang = () => { held = []; return s; };
  s.answer = async (e) => { const h = held; held = null; h.forEach((r) => r(e)); await wait(5); };
  return s;
}
async function opened(b, ...others) {
  const ws = new Workspace(b, { now: () => Date.parse('2027-01-05T10:00:00Z'), limit: LIMIT });
  await ws.load();
  await ws.attachAll(others.map((s) => ({ key: s.name.toLowerCase(), name: s.name, storage: s, had: true })));
  return ws;
}
const timed = async (p) => { const t = Date.now(); await p; return Date.now() - t; };

test('silent when it is attached: the base and the other go on, it is unavailable, and says so', async () => {
  const x = silent(board()).hang(), ws = await opened(base(), x, hr());
  assert.deepEqual([states(ws), ids(ws)], [['Board unavailable failed', 'HR open'], ['a', 'y']]);
  const [f] = ws.folders();
  assert.match(f.message, /^The restricted folder “Board” can't be read: it did not answer in 1 second\. /);
  assert.deepEqual([f.shown, f.emptied], [false, false]);
  assert.equal(new Workspace(base()).limit, 30000, 'thirty seconds, when nothing else is said');
});

test('silent when the folders are loaded again, and two at once: one time to wait, not one for each', async () => {
  const x = silent(board()), y = silent(hr()), ws = await opened(base(), x, y);
  x.hang(); y.hang();
  const ms = await timed(ws.load());
  assert.ok(ms < 2 * LIMIT, String(ms));
  assert.deepEqual([states(ws), ids(ws)], [['Board unavailable failed', 'HR unavailable failed'], ['a', 'x', 'y']]);
  const both = [silent(board()).hang(), silent(hr()).hang()];
  assert.ok(await timed(opened(base(), ...both)) < 2 * LIMIT);
});

test('silent after it was read: what was read stays, nothing is written in it, and the base is as always', async () => {
  const b = base(), x = silent(board()), ws = await opened(b, x);
  x.hang();
  assert.equal((await ws.refresh()).folders, true);
  assert.deepEqual([states(ws), ids(ws), ws.folders()[0].shown], [['Board unavailable failed'], ['a', 'x'], true]);
  assert.match(ws.folders()[0].message, /did not answer.* The page shows what it read before\.$/);
  await assert.rejects(ws.save([change(ws, 'x', { title: 'Z' })]), code('unavailable'));
  await assert.rejects(ws.move({ id: 'a', from: '', to: 'board', data: Object.assign({}, ws.model.task.get('a'), { list: 'b1' }) }), code('unavailable'));
  await assert.rejects(ws.move({ id: 'x', from: 'board', to: '', data: Object.assign({}, ws.model.task.get('x'), { list: null }) }), code('unavailable'));
  assert.deepEqual([x.writes, b.writes], [[], []]);
  await ws.save([change(ws, 'a', { title: 'Still' })]);
  assert.deepEqual(b.writes, [T('a')]);
});

test('it is waited for once: the next readings do not wait, and ask nothing while the first is not answered', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang();
  const n = x.asked;
  await ws.refresh();
  for (let i = 0; i < 5; i++) { const ms = await timed(ws.refresh()); assert.ok(ms < LIMIT, String(ms)); }
  assert.equal(x.asked, n + 1);
  assert.equal((await ws.refresh()).folders, false, 'said once');
});

test('answered late: taken at the next reading, never before, and the folder is as any other again', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang();
  outside(x, T('x'), '"X"', '"X2"');
  await ws.refresh();
  const model = ws.model, text = ws.seen('task', 'x'), files = ws.files;
  await x.answer();
  assert.equal(ws.model, model);
  assert.equal(ws.seen('task', 'x'), text, 'the text of a page drawn before is the one it was drawn from');
  assert.equal(ws.files.get('Board: ' + T('x')), files.get('Board: ' + T('x')));
  assert.equal(states(ws)[0], 'Board unavailable failed');
  const out = await ws.refresh();
  assert.deepEqual([out.folders, out.changed, states(ws)], [true, ['Board: ' + T('x')], ['Board open']]);
  assert.equal(ws.model.task.get('x').title, 'X2');
  await ws.save([change(ws, 'x', { title: 'X3' })]);
  assert.deepEqual(x.writes, [T('x')]);
  outside(x, T('x'), '"X3"', '"X4"');
  await ws.refresh(); assert.equal(ws.model.task.get('x').title, 'X4', 'read and waited for as before');
});

test('answered late, for a folder never read: its tasks appear', async () => {
  const x = silent(board()).hang(), ws = await opened(base(), x);
  await x.answer();
  assert.deepEqual(ids(ws), ['a']);
  const out = await ws.refresh();
  assert.deepEqual([out.added, ids(ws), states(ws)], [['Board: ' + T('x'), 'Board: tasks/tasks.toml'], ['a', 'x'], ['Board open']]);
});

test('answered late with a failure: that is what is said; it is asked again without waiting, and comes back', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang(); await ws.refresh();
  await x.answer(Object.assign(new Error('The network path was not found'), { name: 'NetworkError' }));
  x.hang();
  const ms = await timed(ws.refresh());
  assert.ok(ms < LIMIT, String(ms));
  assert.match(ws.folders()[0].message, /can't be read: The network path was not found\./);
  await x.answer();
  await ws.refresh();
  assert.deepEqual([states(ws), ids(ws)], [['Board open'], ['a', 'x']]);
});

test('answered late with no file at all: lost, not empty; for one that never had any it is a new folder', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang(); await ws.refresh();
  for (const p of Object.keys(x.files)) delete x.files[p];
  await x.answer(); await ws.refresh();
  assert.deepEqual([states(ws), ws.folders()[0].emptied, ids(ws)], [['Board unavailable failed'], true, ['a', 'x']]);
  const never = silent(watched({}, 'New')).hang(), w = new Workspace(base(), { limit: LIMIT });
  await w.load(); await w.attach({ key: 'n', name: 'New', storage: never, had: false });
  await never.answer(); await w.refresh();
  assert.deepEqual(states(w), ['New open']);
  const lost = silent(watched({}, 'Lost')).hang(), v = await opened(base(), lost);
  await lost.answer(); await v.refresh();
  assert.deepEqual(states(v), ['Lost unavailable empty']);
});

test('what came late is read once more: it may be old, and a folder that is silent again is not back', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang(); await ws.refresh();
  outside(x, T('x'), '"X"', '"X2"'); await x.answer();
  outside(x, T('x'), '"X2"', '"X3"');
  assert.deepEqual((await ws.refresh()).changed, ['Board: ' + T('x')], 'named once');
  assert.deepEqual([states(ws), ws.model.task.get('x').title], [['Board open'], 'X3']);
  x.hang(); await ws.refresh();
  outside(x, T('x'), '"X3"', '"X4"'); await x.answer(); x.hang();
  await ws.refresh();
  assert.deepEqual([states(ws), ws.model.task.get('x').title], [['Board unavailable failed'], 'X4']);
  await assert.rejects(ws.save([change(ws, 'x', { title: 'Z' })]), code('unavailable'));
});

test('one found with no file that then does not answer is no longer said to be empty', async () => {
  const x = silent(board()), ws = await opened(base(), x), files = Object.assign({}, x.files);
  for (const p of Object.keys(x.files)) delete x.files[p];
  await ws.refresh(); assert.equal(ws.folders()[0].emptied, true);
  Object.assign(x.files, files); x.hang();
  await ws.refresh();
  assert.deepEqual([ws.folders()[0].emptied, /did not answer/.test(ws.folders()[0].message)], [false, true]);
});

test('no clock is left running once the folder answered', async () => {
  const clocks = () => process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length, n = clocks();
  const ws = new Workspace(base()); await ws.load();
  await ws.attach({ key: 'k', name: 'Board', storage: board() }); await ws.refresh(); await ws.retry('k');
  assert.equal(clocks(), n);
});

test('just inside the limit is in time', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang();
  const reading = ws.refresh(); await wait(LIMIT / 3); await x.answer(); await reading;
  assert.deepEqual(states(ws), ['Board open']);
});

test('Try again waits for an answer again, and does not stand behind the call that hangs', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang(); await ws.refresh();
  assert.match((await ws.retry('board')).message, /did not answer/);
  assert.deepEqual(ids(ws), ['a', 'x'], 'what was read stays');
  const list = x.list; x.list = async (d) => { x.list = list; const s = board(); return s.list(d); }; // the share is back; the old calls are not
  const other = board();
  assert.equal((await ws.retry('board', { storage: other })).state, 'open');
  await ws.save([change(ws, 'x', { title: 'Back' })]);
  assert.deepEqual(other.writes, [T('x')]);
  outside(x, T('x'), '"X"', '"Old"');
  await x.answer(); await ws.refresh();
  assert.equal(ws.model.task.get('x').title, 'Back', 'the answer to a call given up is not taken');
  assert.deepEqual(states(ws), ['Board open']);
});

test('Try again answered late is taken as the one asked: also that the folder is empty', async () => {
  const s = silent(watched({}, 'Board')), ws = await opened(base(), s);
  assert.deepEqual(states(ws), ['Board unavailable empty']);
  s.hang();
  assert.equal((await ws.retry('board', { empty: true })).state, 'unavailable');
  await s.answer(); await ws.refresh();
  assert.deepEqual(states(ws), ['Board open']);
});

test('detached while it hangs: its answer changes nothing, and it can be attached again', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang(); await ws.refresh();
  await ws.detach('board');
  const model = ws.model;
  await x.answer(); await ws.refresh();
  assert.deepEqual([ws.model === model, ids(ws)], [true, ['a']]);
  await ws.attach({ key: 'board', name: 'Board', storage: x, had: true });
  assert.deepEqual(ids(ws), ['a', 'x']);
});

test('a save that reads the folder again before it writes does not take what came late: the folder is still unavailable', async () => {
  const x = silent(board()), ws = await opened(base(), x);
  x.hang(); outside(x, T('x'), '"X"', '"X2"'); await ws.refresh(); await x.answer();
  await ws.refresh({ hold: ['Board: ' + T('x')] });
  assert.deepEqual([states(ws), ws.model.task.get('x').title], [['Board unavailable failed'], 'X']);
  await ws.refresh();
  assert.deepEqual([states(ws), ws.model.task.get('x').title], [['Board open'], 'X2']);
});

test('the base has no limit: without it there is nothing to show', async () => {
  const b = silent(base()), ws = await opened(b, board());
  b.hang();
  let done = false;
  const reading = ws.refresh().then(() => { done = true; });
  await wait(LIMIT * 3); assert.equal(done, false);
  await b.answer(); await reading;
  assert.deepEqual(states(ws), ['Board open']);
});

test('attached together: labels and order as one by one; a key twice is refused and attaches nothing', async () => {
  const ws = new Workspace(base(), { limit: LIMIT }); await ws.load();
  const of = (key, s) => ({ key, name: 'Same', storage: s });
  const got = await ws.attachAll([of('1', board()), of('2', hr())]);
  assert.deepEqual([got.map((f) => f.label), ids(ws)], [['Same', 'Same (2)'], ['a', 'x', 'y']]);
  assert.deepEqual(await ws.attachAll([]), []);
  await assert.rejects(ws.attachAll([of('3', watched({})), of('3', watched({}))]), /already attached: 3/);
  await assert.rejects(ws.attachAll([of('4', watched({})), of('1', watched({}))]), /already attached: 1/);
  assert.equal(ws.folders().length, 2);
});
