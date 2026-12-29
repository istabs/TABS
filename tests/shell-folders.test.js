// Restricted folders in the shell (main.js): attached, detached, reopened, their states above the page, what a page is
// told, and the question of a move. Folders are in memory behind handles that behave as the browser's; the chooser and
// the browser's question are tried by hand.
// @relation(STO-0049, scope=file)
// @relation(STO-0051, scope=file)
// @relation(STO-0053, scope=file)
// @relation(STO-0054, scope=file)
// @relation(STO-0056, scope=file)
// @relation(STO-0055, scope=file)
// @relation(UI-0037, scope=file)
// @relation(UI-0038, scope=file)
// @relation(TSK-0013, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../app/js/services/tasks.js');
const C = require('../app/js/services/common.js');
const { shell, formEl } = require('./page-shell.js');
const { base, board, hr, watched, task, lists, T } = require('./folders.js');
const { texts } = require('./example.js');

const HOSTILE = '<img src=x>';
// A handle as the browser gives it. `perm`: what the browser says now; `answer`: what the person will; `inside`: its base.
function handle(storage, more) {
  const h = Object.assign({ name: storage.name, storage, perm: 'granted', answer: 'granted', asked: 0 }, more);
  h.isSameEntry = async (o) => o.storage === h.storage;
  h.resolve = async (o) => (o.inside === h.storage ? [o.name] : null);
  h.queryPermission = async () => h.perm;
  h.requestPermission = async () => { h.asked++; if (h.refuse) throw new Error('needs a click'); h.perm = h.answer; return h.perm; };
  const list = storage.list;
  storage.list = async (d) => { if (h.perm !== 'granted') throw Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }); return list(d); };
  return h;
}
// The shell with the base `b` opened from "Reopen", the restricted folders `kept` remembered with it. `db`: what the
// browser keeps, as folders.change sees it (null: it keeps nothing).
async function opened(b, kept = [], opts = {}) {
  const entry = { key: 'k', name: 'data', handle: handle(b), restricted: kept.map((h, i) => ({ key: 'r' + i, name: h.name, handle: h, had: !!h.had })) };
  const db = { list: opts.forgets ? null : [Object.assign({}, entry)] }, picked = [];
  const F = require('../app/js/ui/folders.js');
  const s = await shell({}, Object.assign({ demo: false, storage: b, remembered: entry, folders: {
    allow: F.allow, newKey: () => 'n' + picked.length,
    reopen: async (e) => e,
    pickRestricted: async () => { const h = s.next; picked.push(h); if (!h) throw Object.assign(new Error('closed'), { name: 'AbortError' }); if (h instanceof Error) throw h; return h; },
    attached: async (key) => { if (db.broken) throw new Error('no answer'); const e = (db.list || []).find((x) => x.key === key); return e ? F.restrictedOf(e) : null; },
    change: async (key, fn) => { if (!db.list) return false; db.list = db.list.map((e) => (e.key === key ? Object.assign({}, e, { restricted: fn(F.restrictedOf(e)) }) : e)); return true; }
  } }, opts));
  await s.click({ 'data-action': 'reopen-folder' });
  s.db = db; s.picked = picked;
  s.repo = () => s.w.TABS.shell.repo;
  s.titles = () => s.repo().model.tasks.map((t) => t.title).sort();
  s.states = () => s.ids['folder-states'].innerHTML;
  s.attach = async (h) => { s.next = h; await s.click({ 'data-action': 'attach-folder' }); return s.messages().join(''); };
  s.press = (action, key) => s.click({ 'data-action': action, 'data-key': key });
  return s;
}
const EMPTY = () => watched({}, 'New');

// ---- attaching

test('one folder is as before: a plain repository, nothing said, and a page may offer to attach', async () => {
  const s = await opened(base());
  assert.equal(s.repo().attach, undefined);
  assert.equal(s.states(), '');
  assert.deepEqual([Array.from(s.last().ctx.folders), s.last().ctx.canAttach], [[], true]);
});

test('attached: its tasks show with the others, it is remembered with the base and the base has no trace of it', async () => {
  const b = base(), s = await opened(b);
  assert.match(await s.attach(handle(board())), /msg success.*Attached the restricted folder “Board”\./);
  assert.deepEqual(s.titles(), ['A', 'X']);
  assert.deepEqual(s.db.list[0].restricted.map((r) => [r.key, r.name, r.had]), [['n1', 'Board', true]]);
  assert.deepEqual(b.writes, []);
  assert.match(await s.attach(handle(hr())), /“HR”/);
  assert.deepEqual(s.titles(), ['A', 'X', 'Y']);
  assert.deepEqual(s.last().ctx.folders.map((f) => [f.label, f.state]), [['Board', 'open'], ['HR', 'open']]);
});

test('a new empty folder is attached and said to have nothing; one with a hostile name shows it as text', async () => {
  const s = await opened(base()), e = EMPTY();
  e.name = HOSTILE;
  const said = await s.attach(handle(e));
  assert.match(said, /“&lt;img src=x&gt;”, which has no list and no task yet\./);
  assert.equal(s.db.list[0].restricted[0].had, false);
});

test('refused: the base itself, one already attached, a data folder of its own, a copy, one that can\'t be read; the page goes on', async () => {
  const b = base(), one = board(), s = await opened(b);
  assert.match(await s.attach(handle(b)), /msg error.*is the data folder that is open/);
  assert.equal(s.repo().attach, undefined, 'still one folder');
  const own = [watched({ 'settings.toml': 'schema = 1\n' }, 'Other'), watched({ 'people.toml': 'schema = 1\n' }, HOSTILE)];
  for (const x of own) assert.match(await s.attach(handle(x)), /data folder of its own.*It was not attached\./);
  assert.match(await s.attach(handle(watched({ 'tasks/tasks.toml': lists(['1', 'Copy']) }, 'Copy'))), /as a copy of that folder has/);
  assert.match(await s.attach(handle(hr(), { perm: 'denied' })), /has to be allowed to use it again/);
  assert.equal(s.repo().attach, undefined);
  await s.attach(handle(one));
  assert.match(await s.attach(handle(one)), /already attached, as “Board”/);
  assert.match(await s.attach(handle(own[0])), /It was not attached/);
  assert.deepEqual(s.repo().folders().map((f) => f.label), ['Board'], 'with one attached already');
  assert.equal(s.db.list[0].restricted.length, 1);
  assert.equal(s.states(), '', 'one refused is not a folder that is away');
  await s.minute();
  assert.doesNotMatch(s.messages().join(''), /changed outside/, 'and it is not a change made elsewhere');
});

test('one inside the data folder is asked about; the chooser closed or failing changes nothing', async () => {
  const b = base(), s = await opened(b), inside = () => handle(board(), { inside: b });
  await s.attach(inside());
  assert.match(s.asked[0], /“Board” is inside the data folder: whoever can open the data folder can open it too/);
  assert.equal(s.repo().attach, undefined);
  s.answers.push(true);
  await s.attach(inside());
  assert.deepEqual(s.titles(), ['A', 'X']);
  assert.doesNotMatch(await s.attach(null), /error/, 'closed');
  assert.match(await s.attach(new Error('refused <b>')), /Could not use the folder: refused &lt;b&gt;/);
  assert.equal(s.repo().folders().length, 1);
});

test('what is typed: asked before attaching; kept when the chooser is closed', async () => {
  const s = await opened(base());
  await s.input(formEl('f', { title: ['a', 'b'] }));
  await s.attach(handle(board()));
  assert.equal(s.picked.length, 0, 'not agreed: not even chosen');
  s.answers.push(true);
  await s.attach(null);
  assert.equal(s.w.TABS.shell.dirty, true);
  s.answers.push(true);
  await s.attach(handle(board()));
  assert.deepEqual([s.titles(), s.w.TABS.shell.dirty], [['A', 'X'], false]);
});

test('a browser that keeps nothing: attached for now, and said', async () => {
  const s = await opened(base(), [], { forgets: true });
  assert.match(await s.attach(handle(board())), /msg warning.*did not keep it: attach it again the next time/);
  assert.deepEqual(s.titles(), ['A', 'X']);
});

test('the data folder lost while attaching: said, and nothing is attached', async () => {
  const b = base(), s = await opened(b);
  b.gone = true; b.down = Object.assign(new Error('The data folder is no longer there.'), { code: 'gone' });
  assert.match(await s.attach(handle(board())), /no longer there/);
  assert.deepEqual([s.repo().attach, s.db.list[0].restricted.length], [undefined, 0]);
});

test('not offered, and nothing done, in the demonstration and in a folder of files', async () => {
  const demo = await shell(texts());
  assert.equal(demo.last().ctx.canAttach, false);
  await demo.click({ 'data-action': 'attach-folder' });
  assert.equal(demo.w.TABS.shell.repo.attach, undefined);
  const s = await opened(base(), [], { canPick: false });
  assert.equal(s.picked.length, 0);
});

// ---- detaching

test('detached after a question: no file changed, forgotten here, and with the last one the repository is a plain one', async () => {
  const one = board(), two = hr(), s = await opened(base(), [handle(one), handle(two)]);
  assert.deepEqual(s.titles(), ['A', 'X', 'Y']);
  await s.press('detach-folder', 'r0');
  assert.match(s.asked[0], /Detach the restricted folder “Board”\?/);
  assert.equal(s.titles().length, 3, 'not agreed');
  s.answers.push(true); await s.press('detach-folder', 'r0');
  assert.deepEqual([s.titles(), s.db.list[0].restricted.map((r) => r.key)], [['A', 'Y'], ['r1']]);
  await s.press('detach-folder', 'r0');
  await s.press('detach-folder', 'constructor');
  assert.equal(s.asked.length, 2, 'not attached: nothing asked');
  s.answers.push(true); await s.press('detach-folder', 'r1');
  assert.deepEqual([s.titles(), s.repo().attach, s.db.list[0].restricted], [['A'], undefined, []]);
  assert.deepEqual([one.writes, two.writes], [[], []]);
  assert.match(s.messages().join(''), /Detached the restricted folder “HR”\./);
});

// @relation(SEC-0008, scope=function)
test('an Undo offered before a folder is detached is forgotten: it would write its task in the base', async () => {
  const b = base(), s = await opened(b, [handle(board())]);
  let undone = 0;
  s.behaviour.action = async (ctx) => { if (await ctx.run((repo) => V.complete_task(repo, ctx.actor, 'x'))) ctx.done('Done.', null, null, { label: 'Undo', run: () => { undone++; } }); };
  s.w.TABS.shell.who = '1';
  await s.click({ 'data-action': 'act' });
  const n = s.messages().join('').match(/data-offer="(\d+)"/)[1];
  s.answers.push(true); await s.press('detach-folder', 'r0');
  await s.click({ 'data-action': 'offer', 'data-offer': n });
  assert.equal(undone, 0);
  assert.deepEqual(b.writes, []);
});

test('the alerts follow: those of a folder detached no longer wait', async () => {
  const soon = new Date(Date.now() + 36e5).toISOString().slice(0, 19) + 'Z';
  const one = board({ [T('late')]: task('Secret late', '\n[[reminders]]\nid = "r1"\nat = ' + soon + '\n') });
  const s = await opened(base(), [handle(one)]), waits = (what) => s.last().ctx.alerts.view()[what || 'waiting'].map((x) => x.alert.title);
  s.repo().base.clock = () => Date.now() + 2 * 36e5;
  await s.focus();
  assert.deepEqual(waits(), ['Secret late']);
  s.answers.push(true); await s.press('detach-folder', 'r0');
  assert.deepEqual(waits(), []);
  await s.attach(handle(one));
  assert.deepEqual(waits('coming'), ['Secret late'], 'and those of one attached do');
});

// ---- reopening, and the states

test('the click that reopens asks for every folder the browser would ask about, and for no other', async () => {
  const p = handle(board(), { perm: 'prompt' }), g = handle(hr());
  const s = await opened(base(), [p, g]);
  assert.deepEqual([p.asked, g.asked], [1, 0]);
  assert.deepEqual([s.titles(), s.states()], [['A', 'X', 'Y'], '']);
});

test('one the browser wants another click for is unavailable, said above the page; Try again opens it', async () => {
  const p = handle(board(), { perm: 'prompt', refuse: true, had: true }), s = await opened(base(), [p, handle(hr())]);
  assert.deepEqual(s.titles(), ['A', 'Y'], 'the others work');
  assert.match(s.states(), /^<p class="banner read-only" role="status">The restricted folder “Board” can&#39;t be read: the browser has to be allowed to use it again\. Until then its tasks are not shown and their reminders do not come\./);
  assert.match(s.states(), /data-action="retry-folder" data-key="r0"/);
  assert.doesNotMatch(s.states(), /empty-folder/);
  await s.press('retry-folder', 'r0');
  assert.match(s.messages().join(''), /msg error.*“Board” still can&#39;t be used/);
  assert.equal(s.db.list[0].restricted[0].had, true, 'one that can\'t be read is not one without files');
  p.refuse = false;
  await s.press('retry-folder', 'r0');
  assert.deepEqual([s.titles(), s.states()], [['A', 'X', 'Y'], '']);
  assert.match(s.messages().join(''), /“Board” was opened again/);
  assert.equal(s.db.list[0].restricted[0].had, true);
  await s.press('retry-folder', 'no such');
  p.perm = 'prompt'; p.answer = 'denied';
  await s.press('retry-folder', 'r0');
  assert.match(s.states(), /has to be allowed.*The page shows what it read before\.\n<button/s);
});

test('a folder that had files and has none is not shown as empty; the person may say that it is', async () => {
  const e = handle(EMPTY(), { had: true }), s = await opened(base(), [e]);
  assert.match(s.states(), /“New” has no file, and it had some/);
  await s.press('retry-folder', 'r0');
  assert.match(s.states(), /has no file/, 'trying again is no answer');
  await s.press('empty-folder', 'r0');
  assert.match(s.states(), /has no file/, 'not agreed');
  s.answers.push(true); await s.press('empty-folder', 'r0');
  assert.equal(s.states(), '');
  assert.equal(s.db.list[0].restricted[0].had, false, 'the next time it is an empty folder');
});

test('a folder that goes away while open is said without a word of the rest changing, and its return too', async () => {
  const one = board(), s = await opened(base(), [handle(one)]);
  one.down = Object.assign(new Error('x'), { code: 'gone' });
  let n = s.pageCalls.length;
  await s.minute();
  assert.match(s.states(), /“Board” can&#39;t be read: it is no longer there\..*attach it where it is now\. The page shows what it read before\./);
  assert.doesNotMatch(s.states(), /Until then its tasks are not shown/);
  assert.ok(s.pageCalls.length > n, 'drawn again: what may be changed is another');
  assert.match(s.messages().join(''), /A restricted folder went away or came back/);
  const x = s.repo().model.task.get('x'), a = s.repo().model.task.get('a');
  s.w.TABS.shell.who = '1';
  await s.hash('#/tasks');
  assert.deepEqual([s.last().ctx.canEdit(x), s.last().ctx.canEdit(a), s.last().ctx.canEdit(null)], [false, true, true]);
  n = s.pageCalls.length;
  const said = s.states();
  s.ids['folder-states'].innerHTML = 'as it was';
  await s.minute();
  assert.equal(s.pageCalls.length, n, 'said once');
  assert.equal(s.states(), 'as it was', 'not drawn again: its button may have the keyboard');
  s.ids['folder-states'].innerHTML = said;
  one.down = null;
  await s.minute();
  assert.equal(s.states(), '');
  assert.equal(s.last().ctx.canEdit(s.repo().model.task.get('x')), true);
});

test('hidden: a restricted folder is read each minute too, and what became of it is said when the page is seen', async () => {
  const one = board(), s = await opened(base(), [handle(one)]);
  await s.hide();
  one.files[T('x')] = { text: one.files[T('x')].text.replace('"X"', '"X2"'), lastModified: ++one.clock };
  await s.minute();
  assert.deepEqual(s.titles(), ['A', 'X2']);
  one.down = Object.assign(new Error('x'), { code: 'gone' });
  await s.minute(); await s.minute();
  assert.match(s.states(), /“Board” can&#39;t be read/);
  one.down = null;
  await s.minute();
  assert.equal(s.states(), '');
  const count = (re) => s.messages().filter((x) => re.test(x)).length, before = count(/A restricted folder went away/);
  await s.see();
  assert.deepEqual([before, count(/A restricted folder went away/), count(/The data folder changed/)], [0, 1, 1]);
});

// @relation(STO-0057, scope=function)
test('one that neither answers nor fails: the page opens without it, says so, and has it once it answers', async () => {
  const one = board(), h = handle(one), list = one.list, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let held = [];
  one.list = (d) => (held ? new Promise((r) => held.push(() => r(list(d)))) : list(d));
  const s = await opened(base(), [h], { limit: 40, hurry: 10 });
  assert.match(s.told.join(''), /Waiting for the restricted folders\./);
  assert.deepEqual(s.messages(), [], 'and no more once it is open');
  assert.deepEqual(s.titles(), ['A']);
  assert.match(s.states(), /“Board” can&#39;t be read: it did not answer in 1 second\..*Try again asks it anew\. Until then its tasks are not shown[^]*data-action="retry-folder"/);
  const n = s.pageCalls.length;
  await s.minute(); await s.minute();
  assert.equal(s.pageCalls.length, n, 'said once');
  s.w.TABS.shell.who = '1';
  s.behaviour.action = async (ctx) => { s.result = await ctx.run((repo) => V.complete_task(repo, ctx.actor, 'a')); };
  await s.click({ 'data-action': 'act' });
  assert.equal(s.repo().model.task.get('a').status, 'done', 'the data folder is worked with meanwhile');
  const go = held; held = null; go.forEach((f) => f()); await wait(5);
  await s.minute();
  assert.deepEqual([s.titles(), s.states()], [['A', 'X'], '']);
  assert.match(s.messages().join(''), /A restricted folder went away or came back/);
});

// @relation(STO-0057, scope=function)
test('one that does not answer while it is attached is not attached; Try again gives it its time again', async () => {
  const one = board(), h = handle(one), list = one.list, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let hung = true;
  one.list = (d) => (hung ? new Promise(() => {}) : list(d));
  const s = await opened(base(), [], { limit: 20 });
  await s.attach(h); await wait(60);
  assert.match(s.messages().join(''), /did not answer in 1 second.*It was not attached\./);
  assert.equal(s.repo().attach, undefined);
  const r = await opened(base(), [handle(one)], { limit: 20 });
  await wait(60);
  assert.match(r.states(), /did not answer/);
  await r.press('retry-folder', 'r0'); await wait(60);
  assert.match(r.messages().join(''), /“Board” still can/);
  hung = false;
  await r.press('retry-folder', 'r0');
  assert.deepEqual([r.titles(), r.states()], [['A', 'X'], ''], 'though the first call never answers');
  const quick = await opened(base(), [handle(board())], { hurry: 10 });
  await wait(30);
  assert.doesNotMatch(quick.told.join(''), /Waiting/);
});

test('emptied while open: "It is empty" is offered, and goes on with it empty', async () => {
  const one = board(), s = await opened(base(), [handle(one)]);
  for (const p of Object.keys(one.files)) delete one.files[p];
  await s.minute();
  assert.match(s.states(), /it has no file any more/);
  await s.press('retry-folder', 'r0');
  assert.match(s.states(), /data-action="empty-folder"/, 'after trying again too');
  s.answers.push(true); await s.press('empty-folder', 'r0');
  assert.deepEqual([s.states(), s.titles()], ['', ['A']]);
});

test('a state that changes while the person types is said, and the form stays', async () => {
  const one = board(), s = await opened(base(), [handle(one)]);
  one.down = new Error('no network');
  s.w.document.activeElement = { tagName: 'INPUT', type: 'text', closest: () => null };
  const n = s.pageCalls.length;
  await s.focus();
  assert.match(s.states(), /no network/);
  assert.equal(s.pageCalls.length, n, 'not drawn under the hand');
  s.w.document.activeElement = null;
  await s.focus();
  assert.ok(s.pageCalls.length > n, 'at a later look');
});

test('the first write refused makes the folder one to read: said, and its records can no longer be changed', async () => {
  const one = board(), s = await opened(base(), [handle(one)]);
  s.w.TABS.shell.who = '1';
  one.fail = () => Object.assign(new Error('read only share'), { name: 'NotAllowedError' });
  s.behaviour.action = (ctx) => ctx.run((repo) => V.complete_task(repo, ctx.actor, 'x'));
  await s.click({ 'data-action': 'act' });
  assert.match(s.messages().join(''), /msg error/);
  assert.equal(s.last().ctx.folders[0].state, 'read-only');
  assert.equal(s.last().ctx.canEdit(s.repo().model.task.get('x')), false);
  one.fail = null;
  await s.press('retry-folder', 'r0');
  assert.equal(s.last().ctx.canEdit(s.repo().model.task.get('x')), true, 'opened again');
});

test('the data folder closed: nothing is said of its restricted folders', async () => {
  const s = await opened(base(), [handle(board(), { perm: 'denied' })]);
  assert.notEqual(s.states(), '');
  await s.click({ 'data-action': 'close-folder' });
  assert.equal(s.states(), '');
  await s.click({ 'data-action': 'reopen-folder' });
  assert.notEqual(s.states(), '', 'and said again when it is opened');
});

test('choosing the base again brings its restricted folders', async () => {
  const b = base(), entry = { key: 'k', name: 'data', handle: handle(b), restricted: [{ key: 'r', name: 'Board', handle: handle(board(), { perm: 'prompt' }) }] };
  const s = await shell({}, { demo: false, storage: b, picked: entry, folders: { allow: require('../app/js/ui/folders.js').allow } });
  await s.click({ 'data-action': 'choose-folder' });
  assert.deepEqual(s.w.TABS.shell.repo.model.tasks.map((t) => t.title).sort(), ['A', 'X']);
});

// ---- the question of a move

test('a task that would go to another folder is asked about: moved when agreed, kept as typed when not', async () => {
  const b = base({ [T('m')]: task('M', 'list = "1"\n') }), one = board(), s = await opened(b, [handle(one)]);
  s.w.TABS.shell.who = '1';
  let calls = 0;
  s.behaviour.action = async (ctx, el) => {
    if (await ctx.run((repo, to, journal) => { calls++; return V.save_task(repo, ctx.actor, el.getAttribute('data-id'), Object.assign({ list: el.getAttribute('data-list') || null, folder: el.getAttribute('data-list') ? undefined : '' }, to === undefined ? {} : { move: to, journal })); })) ctx.done('Moved.');
  };
  const go = (id, list) => s.click({ 'data-action': 'act', 'data-id': id, 'data-list': list });
  await go('m', 'b1');
  assert.match(s.asked[0], /'M' would go from the base folder to the restricted folder “Board”.* Move it\?$/s);
  assert.deepEqual([b.writes, one.writes, calls], [[], [], 1]);
  s.answers.push(true); await go('m', 'b1');
  assert.ok(one.text(T('m')) && !b.text(T('m')));
  // it has a journal now, which others would read: with it, without it, or not at all
  // @relation(TSK-0020, scope=line)
  await go('m', '');
  assert.match(s.asked[2], /everybody who has the data folder can open it.* Its journal has 2 noted changes: .*without it, the journal is lost\.$/s);
  assert.equal(Array.from(s.buttons[0], (x) => x.label + '=' + x.value).join(), 'Move without the journal=without,Move with the journal=with,Cancel=null');
  assert.ok(one.text(T('m')), 'not answered: it stays');
  s.answers.push('without'); await go('m', '');
  assert.match(b.text('tasks/journal/m.toml'), /field = "folder"/);
  assert.ok(b.text(T('m')) && !one.text(T('m')), 'to the base, whose key is an empty text');
});

// @relation(TSK-0020, scope=function)
test('a copy whose journal would be read by others: the same question in its own words, and the answer reaches the service', async () => {
  const s = await opened(base(), [handle(board())]), got = [];
  s.w.TABS.shell.who = '1';
  s.behaviour.action = (ctx) => ctx.run((repo, to, journal) => {
    got.push([to, journal]);
    if (!journal) throw C.ServiceError('It has a journal.', { name: 'Moving', move: { from: 'x', to: 'y', copy: true, journal: { entries: 1, changes: 0 } } });
  });
  for (const answer of ['with', 'without', null]) { s.answers.push(answer); await s.click({ 'data-action': 'act' }); }
  assert.deepEqual(got.map((x) => x.join()), [',', 'y,with', ',', 'y,without', ',']);
  assert.equal(Array.from(s.buttons[0], (x) => x.label + '=' + x.value).join(), 'Remove with its journal=without,Remove, keep its journal=with,Cancel=null');
  assert.deepEqual([...new Set(s.asked)], ['It has a journal.']);
});

test('a service that asks again after the answer is told as a refusal, not asked for ever', async () => {
  const s = await opened(base(), [handle(board())]);
  s.w.TABS.shell.who = '1';
  s.behaviour.action = (ctx) => ctx.run((repo) => V.save_task(repo, ctx.actor, 'a', { list: 'b1' }));
  s.answers.push(true, true, true);
  s.repo().model.task.get('x').links = [];
  await s.click({ 'data-action': 'act' });
  assert.ok(s.asked.length <= 1, String(s.asked.length));
  assert.match(s.messages().join(''), /msg error/);
});

// ---- the demonstration

test('?demo&restricted: the example with its restricted folder, which can be detached; without it, one folder', async () => {
  const fs = require('node:fs'), path = require('node:path');
  const dir = path.join(__dirname, '..', 'example-restricted'), restricted = {};
  for (const p of fs.readdirSync(dir, { recursive: true })) if (p.endsWith('.toml')) restricted[p.split(path.sep).join('/')] = fs.readFileSync(path.join(dir, p), 'utf8');
  const s = await shell(texts(), { search: '?demo&restricted', restricted, shift: true }), repo = () => s.w.TABS.shell.repo;
  assert.deepEqual(repo().folders().map((f) => [f.label, f.state]), [['Restricted example', 'open']]);
  assert.deepEqual(Array.from(repo().model.problems), []);
  const today = new Date().getUTCFullYear();
  assert.ok(repo().model.task.get('n0mj5d3k3u1g2h3').due >= (today - 1) + '', 'moved to today');
  assert.match(s.ids.banner.innerHTML, /Demonstration/);
  assert.equal(s.last().ctx.canEdit(repo().model.task.get('n0mj5d3k3u1g2h3')), true);
  s.answers.push(true); await s.click({ 'data-action': 'detach-folder', 'data-key': 'example' });
  assert.equal(repo().attach, undefined);
  assert.equal((await shell(texts(), { restricted })).w.TABS.shell.repo.attach, undefined);
});

// ---- another tab of the browser attaches and detaches (M9 audit, finding 2)

const other = (h, key = 'o') => ({ key, name: h.name, handle: h, had: true });

test('attached in another tab: joined here at the next look, and before anything is written', async () => {
  for (const how of ['focus', 'minute', 'action']) {
    const b = base(), one = board(), s = await opened(b);
    s.w.TABS.shell.who = '1';
    s.db.list[0].restricted = [other(handle(one))];
    if (how !== 'action') { await s[how](); assert.deepEqual(s.titles(), ['A', 'X'], how); }
    s.behaviour.action = async (ctx) => { await ctx.run((repo) => V.quick_add(repo, ctx.actor, 'Dismiss Ana ^Board')); };
    await s.click({ 'data-action': 'act' });
    assert.deepEqual(b.writes, [], how); assert.equal(one.writes.length, 1, how);
    assert.deepEqual(s.w.TABS.shell.remembered.restricted.map((r) => r.key), ['o']);
  }
});

// @relation(SEC-0006, scope=function)
test('detached in another tab: gone here at the next look and before anything is written, with what was offered', async () => {
  const b = base(), one = board(), two = hr(), s = await opened(b, [handle(one), handle(two)]);
  s.db.list[0].restricted = s.db.list[0].restricted.slice(1);
  await s.focus();
  assert.deepEqual(s.titles(), ['A', 'Y']);
  assert.match(s.messages().join(''), /Board.*another tab/);
  s.db.list[0].restricted = [];
  s.behaviour.action = async (ctx) => { await ctx.run((repo) => { s.ran = repo; }); };
  await s.click({ 'data-action': 'act' });
  assert.equal(s.ran.attach, undefined, 'a plain repository again'); assert.deepEqual(s.titles(), ['A']);
  assert.deepEqual([b.writes, one.writes, two.writes], [[], [], []]);
});

test('a form being typed in stays when another tab detaches the folder; the browser\'s storage failing changes nothing', async () => {
  const f = await opened(base(), [handle(board())]);
  f.db.broken = true; f.db.list = [{ key: 'k', restricted: [] }]; await f.focus(); assert.deepEqual(f.titles(), ['A', 'X']);
  const s = await opened(base(), [handle(board())]), drawn = s.pageCalls.length;
  s.db.list = []; await s.focus(); assert.deepEqual(s.titles(), ['A', 'X'], 'the data folder itself is no longer remembered: nothing is known');
  s.db.list = [{ key: 'k', name: 'data', restricted: [] }];
  await s.input(formEl('f', { title: 'typed' }));
  await s.focus();
  assert.deepEqual(s.titles(), ['A']); assert.equal(s.w.TABS.shell.dirty, true); assert.equal(s.pageCalls.length, drawn);
});

test('attached here but not kept by the browser: it stays; the same folder is not attached a second time from another tab', async () => {
  const s = await opened(base()), change = s.TABS.folders.change;
  s.TABS.folders.change = async () => false;
  await s.attach(handle(board())); await s.focus();
  assert.deepEqual(s.titles(), ['A', 'X']);
  s.TABS.folders.change = change;
  const one = board(), t = await opened(base());
  t.db.list[0].restricted = [other(handle(one))];
  assert.match(await t.attach(handle(one)), /already attached/);
  assert.equal(t.db.list[0].restricted.length, 1); assert.deepEqual(t.titles(), ['A', 'X']);
});

test('what another tab did is known before an action, which then runs over the view as it is; an offer of before is forgotten', async () => {
  const one = board(), s = await opened(base(), [handle(one)]);
  s.w.TABS.shell.who = '1';
  let undone = 0;
  s.behaviour.action = async (ctx) => { if (await ctx.run((repo) => V.complete_task(repo, ctx.actor, 'x'))) ctx.done('Done.', null, null, { label: 'Undo', run: () => { undone++; } }); };
  await s.click({ 'data-action': 'act' });
  const n = s.messages().join('').match(/data-offer="(\d+)"/)[1];
  s.db.list[0].restricted = [];
  const drawn = s.pageCalls.length; let during;
  s.behaviour.action = async (ctx) => { await ctx.run(() => { during = s.pageCalls.length; }); };
  await s.click({ 'data-action': 'act' });
  assert.equal(during, drawn, 'not drawn under the form being sent');
  await s.click({ 'data-action': 'offer', 'data-offer': n }); assert.equal(undone, 0);
  await s.focus(); assert.ok(s.pageCalls.length > drawn, 'drawn at the next look');
});

test('detached here and not noted by the browser: it stays detached; opening the data folder again goes by the browser', async () => {
  const s = await opened(base(), [handle(board())]), change = s.TABS.folders.change;
  s.TABS.folders.change = async () => false;
  s.answers.push(true); await s.press('detach-folder', 'r0'); await s.focus();
  assert.deepEqual(s.titles(), ['A']);
  s.TABS.folders.change = change;
  s.w.TABS.shell.remembered = s.db.list[0];
  await s.click({ 'data-action': 'reopen-folder' }); assert.deepEqual(s.titles(), ['A', 'X']);
  s.db.list[0] = Object.assign({}, s.db.list[0], { restricted: [] }); await s.focus();
  assert.deepEqual(s.titles(), ['A']);
});

test('the browser slow to say what is attached: a look, a reading and an action wait for it, and one that does not answer is not asked again at once', async () => {
  for (const what of ['focus', 'action']) {
    const s = await opened(base(), [handle(board())]), real = s.TABS.folders.attached;
    let free, asked = 0;
    s.TABS.folders.attached = async (k) => { asked++; await new Promise((r) => { free = r; }); return real(k); };
    s.db.list[0].restricted = [];
    const look = s.last().ctx.alerts.look(); await new Promise((r) => setTimeout(r, 5));
    assert.equal(asked, 1);
    let ran = null;
    s.behaviour.action = async (ctx) => { await ctx.run((repo) => { ran = repo; }); };
    const next = what === 'focus' ? s.focus() : s.click({ 'data-action': 'act' });
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual([asked, ran], [1, null], 'one at a time');
    s.TABS.folders.attached = real; free(); await look; await next;
    assert.deepEqual(s.titles(), ['A'], what); if (what === 'action') assert.equal(ran.attach, undefined);
  }
  const s = await opened(base()); let asked = 0;
  s.TABS.folders.attached = async () => { asked++; throw new Error('no answer'); };
  await s.focus(); await s.focus(); assert.equal(asked, 1);
});

// @relation(SEC-0006, scope=function)
test('detached, here or in another tab: its titles are taken from the browser at once; when they can\'t be, it is said', async () => {
  const { fakeIndexedDB } = require('./fake-idb.js');
  const kept = () => ({ folder: 'folder:k', alerts: [{ key: 'x@1', task: 'x', title: 'Secret', folder: 'r0', at: '2030-01-01T00:00:00Z' }] });
  try {
    for (const how of ['here', 'other', 'fails']) {
      const db = fakeIndexedDB(); globalThis.indexedDB = db.indexedDB;
      const s = await opened(base(), [handle(board())]);
      db.data.set('alerts', kept());
      if (how === 'fails') db.fail = 'write';
      if (how === 'other') { s.db.list[0].restricted = []; await s.focus(); } else { s.answers.push(true); await s.press('detach-folder', 'r0'); }
      const said = s.messages().join('');
      assert.equal(db.data.get('alerts').alerts.length, how === 'fails' ? 1 : 0, how);
      if (how === 'fails') assert.match(said, /msg warning.*could not be taken from this browser/); else assert.doesNotMatch(said, /could not be taken/);
    }
  } finally { delete globalThis.indexedDB; }
});
