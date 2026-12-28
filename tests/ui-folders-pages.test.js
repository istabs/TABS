// The pages drawn over a data folder and restricted folders: none, one and many, a folder that can only be read, a hostile
// folder name; what each form writes, and the other copy of a task removed.
// @relation(UI-0039, scope=file)
// @relation(UI-0037, scope=file)
// @relation(STO-0050, scope=file)
// @relation(SEC-0004, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../app/js/ui/router.js');
const W = require('../app/js/ui/who.js');
const E = require('../app/js/ui/errors.js');
const lists = require('../app/js/ui/pages/task-lists.js');
const forms = require('../app/js/ui/pages/task-form.js');
const listPages = require('../app/js/ui/pages/lists.js');
const board = require('../app/js/ui/pages/board.js');
const calendar = require('../app/js/ui/pages/calendar.js');
const shellPages = require('../app/js/ui/pages/shell-pages.js');
const { clean, HOSTILE } = require('./pages.js');
const { list, lists: listsFile, task, T, watched, base, board: boardFolder, hr, joined } = require('./folders.js');

const NOW = Date.parse('2027-01-05T10:00:00Z');
const PAGES = { today: lists.today, 'tasks:list': lists.list, 'tasks:detail': forms.detail, 'tasks:create': forms.create,
  'tasks:edit': forms.edit, 'lists:list': listPages.list, 'lists:create': listPages.create, 'lists:edit': listPages.edit,
  board: board, calendar: calendar, problems: shellPages.problems, alerts: require('../app/js/ui/pages/alerts.js') };
const HREFS = ['#/tasks', '#/board', '#/calendar', '#/lists'];

function open(ws, hash, opts = {}) {
  const route = R.parse(hash), page = PAGES[route.name], view = { said: [], route };
  const texts = {};
  let drawing = false, over = new Map();
  const context = () => {
    const m = ws.model, actor = W.actor(m, opts.person === undefined ? '1' : opts.person), folders = ws.folders ? ws.folders() : [];
    return {
      repo: ws, model: m, route, actor, can: W.permissions(actor, false), readOnly: false, demo: false, folderName: 'data', folderKey: 'f',
      folders, canEdit: (r) => W.canEdit(m, actor, false, folders, r), panel: false, redraw: false, now: NOW, today: () => '2027-01-05', form: null,
      fill: (n, s) => (opts.typed ? (opts.partial ? Object.assign({}, s, opts.typed) : opts.typed) : s), errors: () => ({}),
      seen: (kind, id) => { const k = kind + ':' + (id || ''); if (Object.hasOwn(texts, k)) return texts[k]; assert.ok(drawing, 'not asked when drawn: ' + k); return (texts[k] = ws.seen(kind, id)); },
      shown: (kind, id) => ws.seen(kind, id, over),
      alerts: opts.alerts, href: R.href, withQuery: (c, keep) => R.withQuery(route, c, keep), back: (h) => h, backTo: (h) => h,
      run: async (fn) => { try { const r = await fn(ws); return r === undefined ? true : r; } catch (e) { view.said.push(E.describe(e, ws.model).text); view.refused = e; return false; } },
      done: (text) => { if (text) view.said.push(text); over = new Map(ws.files); }, say: (t) => view.said.push(t), go: () => {}, render: () => {}
    };
  };
  view.render = () => { drawing = true; over = new Map(ws.files); try { const c = context(); view.title = page.title(c); view.html = page.render(c).text; } finally { drawing = false; } return view.html; };
  view.send = async (name, values) => { delete view.refused; await page.forms[name](context(), values, { reset: () => {} }); return view; };
  view.remove = async () => { delete view.refused; await page.forms.delete(context()); };
  view.act = async (name, attrs, more = {}) => { delete view.refused; await page.actions[name](context(), Object.assign({ getAttribute: (k) => (k in attrs ? attrs[k] : null) }, more)); return view; };
  view.render();
  return view;
}

const due = 'due = 2027-01-05\n';
const world = async (opts = {}) => {
  const b = base({ [T('a')]: task('In the base', due + 'list = "1"\n') });
  const x = boardFolder({ [T('x')]: task('On the board', due + 'list = "b1"\n'), 'tasks/tasks.toml': listsFile(['b1', 'Work']) });
  const h = hr({ [T('y')]: task('In HR', due) });
  const ws = await joined(b, x, h);
  if (opts.readOnly) { x.fail = () => Object.assign(new Error('no'), { name: 'NotAllowedError' }); await ws.save([{ kind: 'task', id: 'x', data: ws.model.task.get('x') }], {}).catch(() => {}); x.fail = null; }
  return { b, x, h, ws };
};

test('without restricted folders nothing of them shows', async () => {
  const ws = await joined(base());
  for (const hash of HREFS) assert.doesNotMatch(open(ws, hash).html, /restricted|folder|class="badge folder"/i, hash);
  assert.doesNotMatch(open(ws, '#/tasks/new').html, /optgroup|Kept in/);
  assert.doesNotMatch(open(ws, '#/tasks/a').html, /Kept in/);
});

test('with folders: each task of one is marked in the lists, board and calendar, and can be filtered by folder', async () => {
  const { ws } = await world();
  for (const hash of ['#/', '#/tasks', '#/board', '#/calendar?week=2027-01-05']) {
    const html = open(ws, hash).html;
    assert.equal((html.match(/class="badge folder"/g) || []).length, 2, hash);
    assert.match(html, />Board<\/span>/);
  }
  assert.match(open(ws, '#/tasks').html, /<select name="folder"[\s\S]*Every folder[\s\S]*Data folder[\s\S]*Board[\s\S]*HR/);
  const one = (q) => open(ws, '#/tasks?folder=' + q).html;
  assert.match(one('board'), /On the board/); assert.doesNotMatch(one('board'), /In the base|In HR/);
  assert.match(one('-'), /In the base/); assert.doesNotMatch(one('-'), /On the board/);
  assert.match(one('gone'), /In the base[\s\S]*/); assert.match(one('gone'), /On the board/, 'one not attached is not looked at');
  assert.match(one('').match(/<select name="list"[\s\S]*?<\/select>/)[0], /Work \(Board\)/, 'two lists of one name are told apart');
  for (const hash of ['#/board?folder=board', '#/calendar?week=2027-01-05&folder=board']) {
    const h = open(ws, hash).html;
    assert.match(h, /On the board/, hash); assert.doesNotMatch(h, /In the base|In HR/, hash);
  }
  assert.match(open(ws, '#/tasks/x').html, /Kept in<\/dt><dd>the restricted folder “Board”/);
});

test('a folder that can only be read: its tasks are not changed, and it is offered for no new one', async () => {
  const { ws } = await world({ readOnly: true });
  assert.equal(ws.folders()[0].state, 'read-only');
  const table = open(ws, '#/tasks').html;
  assert.match(table, /id="done-x"[^>]* disabled/); assert.doesNotMatch(table, /id="done-a"[^>]* disabled/);
  for (const hash of ['#/board', '#/calendar?week=2027-01-05']) {
    const h = open(ws, hash).html;
    assert.match(h, /data-drag="a"/, hash); assert.doesNotMatch(h, /data-drag="x"|data-way="[a-z]+" data-id="x"|data-days="-?1" data-id="x"/, hash);
  }
  assert.match(open(ws, '#/tasks/x/edit').html, /<h1>Not allowed<\/h1>[\s\S]*can only be read/);
  assert.doesNotMatch(open(ws, '#/tasks/x').html, /data-action="delete"/);
  assert.match(open(ws, '#/tasks/a').html, /data-action="delete"/);
  assert.doesNotMatch(open(ws, '#/tasks/new').html.match(/<select name="list"[\s\S]*?<\/select>/)[0], /Board/);
  const l = open(ws, '#/lists').html;
  assert.doesNotMatch(l, /href="#\/lists\/b1\/edit"/); assert.match(l, /href="#\/lists\/1\/edit"/);
  assert.match(open(ws, '#/lists/b1/edit').html, /Not allowed/);
});

test('the form of a task: lists under their folder, a "No list" for each, and where it will be kept', async () => {
  const { ws } = await world();
  const select = (h) => h.match(/<select name="list"[\s\S]*?<\/select>/)[0];
  const made = open(ws, '#/tasks/new').html;
  assert.deepEqual(select(made).match(/<optgroup label="[^"]*"/g), ['<optgroup label="Data folder"', '<optgroup label="Restricted: Board"', '<optgroup label="Restricted: HR"']);
  assert.match(select(made), /<option value="in:" selected>No list/);
  assert.doesNotMatch(select(made), /<option value=""/, 'no choice without a folder');
  assert.match(made, /data-action="kept"[\s\S]*Kept in the data folder\./);
  assert.match(select(open(ws, '#/tasks/y/edit').html), /<option value="in:hr" selected>No list/);
  assert.match(open(ws, '#/tasks/new?list=b1').html, /Kept in the restricted folder “Board”\./);
  const view = open(ws, '#/tasks/new'), note = { textContent: '' };
  await view.act('kept', {}, { value: 'in:hr', closest: () => ({ querySelector: () => note }) });
  assert.equal(note.textContent, 'Kept in the restricted folder “HR”.');
  await view.act('kept', {}, { value: 'in:', closest: () => ({ querySelector: () => note }) });
  assert.equal(note.textContent, 'Kept in the data folder.');
});

test('what the form writes: a new task in the folder of its choice; "No list" of another folder moves it', async () => {
  const { b, x, h, ws } = await world();
  const values = (more) => Object.assign({ title: 'New', list: 'in:', status: 'todo', priority: 'none', assignee: '' }, more);
  await open(ws, '#/tasks/new').send('task', values({ list: 'in:board' }));
  const made = x.writes.filter((p) => p.startsWith('tasks/items/'));
  assert.equal(made.length, 1); assert.deepEqual(b.writes, []);
  await open(ws, '#/tasks/new').send('task', values({ title: 'Home' }));
  assert.equal(b.writes.length, 1);
  const move = open(ws, '#/tasks/y/edit');
  await move.send('task', Object.assign(forms.valuesOf(ws.model, ws.model.task.get('y')), { list: 'in:board' }));
  assert.equal(move.refused.name, 'Moving');
  assert.ok(h.text(T('y')));
});

test('quick add says the folder, only when there is one to say', async () => {
  const { ws } = await world();
  const view = open(ws, '#/tasks');
  await view.send('quick', { line: 'Call' });
  assert.match(view.said.at(-1), /Added 'Call'\. Kept in the data folder\./);
  await view.send('quick', { line: 'Plan ^Board' });
  assert.ok(view.refused);
  await view.send('quick', { line: 'Plan ^Work' });
  assert.match(view.said.at(-1), /Nothing was added/);
  const one = open(await joined(base()), '#/tasks');
  await one.send('quick', { line: 'Call' });
  assert.equal(one.said.at(-1), "Added 'Call'.");
});

test('the lists page: one table for each folder, ordered in its own; a new list is kept where chosen', async () => {
  const { x, ws } = await world();
  const html = open(ws, '#/lists').html;
  assert.match(html, /<h2>Data folder<\/h2>[\s\S]*<h2>Restricted folder Board<\/h2>[\s\S]*<h2>Restricted folder HR<\/h2>/);
  assert.match(html, /id="up-b1"[^>]* disabled[\s\S]*id="down-b1"[^>]* disabled/, 'the only one of its folder');
  const form = open(ws, '#/lists/new');
  assert.match(form.html, /<select name="folder"[\s\S]*Data folder[\s\S]*Restricted: Board/);
  await form.send('list', { name: 'Hiring', colour: 'grey', folder: 'board' });
  assert.match(x.text('tasks/tasks.toml'), /Hiring/);
  const edit = open(ws, '#/lists/b1/edit');
  assert.match(edit.html, /Kept in the restricted folder “Board”/);
  await edit.send('list', { name: 'Work2', colour: 'grey' });
  assert.match(x.text('tasks/tasks.toml'), /Work2/);
  const order = () => ws.model.lists.filter((l) => ws.model.folderOf.list.get(l.id) === 'board').sort((p, q) => p.position - q.position).map((l) => l.name);
  assert.deepEqual(order(), ['Work2', 'Hiring']);
  await open(ws, '#/lists').act('down', { 'data-id': 'b1' });
  assert.deepEqual(order(), ['Hiring', 'Work2']);
  assert.doesNotMatch(open(await joined(base()), '#/lists/new').html, /name="folder"/);
});

test('a hostile folder name stays text on every page', async () => {
  const x = boardFolder({ [T('x')]: task('X', due + 'list = "b1"\n') });
  x.name = HOSTILE;
  const ws = await joined(base(), x);
  for (const hash of HREFS.concat('#/tasks/new', '#/tasks/x', '#/tasks/x/edit', '#/lists/b1/edit', '#/lists/new', '#/problems')) clean(assert, open(ws, hash).html);
});

test('Problems: the other copy is shown with what differs and removed only by the one who looked at it', async () => {
  const same = 'list = "b1"\n', X = task('X', same);
  const b = base({ [T('x')]: task('X other', 'list = "1"\n') }), x = boardFolder({ [T('x')]: X, 'tasks/tasks.toml': listsFile(['b1', 'Board']) });
  const ws = await joined(b, x);
  const p = open(ws, '#/problems');
  assert.match(p.html, /Tasks in two folders[\s\S]*Shown: the task in the restricted folder “Board”\. Another copy of it is in the data folder/);
  assert.match(p.html, /<th scope="row">Title<\/th><td>X<\/td><td>X other<\/td>/);
  assert.match(p.html, /data-confirm="Remove the copy that differs\?/);
  const print = p.html.match(/data-print="([^"]*)"/)[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  // what was shown is not what is there now
  await b.outside(T('x'), task('Changed', 'list = "1"\n'));
  await p.act('remove-copy', { 'data-id': 'x', 'data-folder': '', 'data-print': print });
  assert.equal(p.refused.name, 'TaskError'); assert.ok(b.text(T('x')));
  const again = open(ws, '#/problems');
  const now = again.html.match(/data-print="([^"]*)"/)[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  await again.act('remove-copy', { 'data-id': 'x', 'data-folder': '', 'data-print': now });
  assert.equal(again.said.at(-1), "Removed the other copy of 'X'.");
  assert.equal(b.text(T('x')), undefined); assert.equal(x.text(T('x')), X);
});

test('Problems: two copies that say the same; who may not remove them gets no button', async () => {
  const b = base({ [T('x')]: task('X', 'list = "1"\n') }), x = boardFolder({ [T('x')]: task('X', 'list = "b1"\n') });
  const ws = await joined(b, x);
  assert.match(open(ws, '#/problems').html, /The two say the same\.[\s\S]*data-action="remove-copy"/);
  assert.doesNotMatch(open(ws, '#/problems', { person: '3' }).html, /data-action="remove-copy"/);
  assert.doesNotMatch(open(await joined(base(), boardFolder()), '#/problems').html, /two folders/);
});

test('a row of a restricted task is acted on: completed, moved on the board and to another day', async () => {
  const { x, ws } = await world();
  await open(ws, '#/tasks').act('toggle', { 'data-id': 'x' }, { checked: true });
  assert.match(x.text(T('x')), /status = "done"/);
  const b = open(ws, '#/board');
  await b.act('drop', { 'data-id': 'x', 'data-to': 'doing', 'data-before': null });
  assert.equal(b.refused, undefined); assert.match(x.text(T('x')), /status = "doing"/);
  const c = open(ws, '#/calendar?week=2027-01-05');
  await c.act('drop', { 'data-id': 'x', 'data-to': '2027-01-06' });
  assert.equal(c.refused, undefined); assert.match(x.text(T('x')), /due = 2027-01-06/);
});

test('the board with more cards than it shows keeps the folder in the link to the rest', async () => {
  const many = {};
  for (let i = 0; i < 101; i++) many[T('m' + i)] = task('M' + i);
  const ws = await joined(base(many), boardFolder());
  assert.match(open(ws, '#/board?folder=-').html, /href="#\/tasks\?[^"]*folder=-[^"]*">and 2 more/);
});

test('an empty list of a restricted folder is deleted from its page', async () => {
  const x = boardFolder({ 'tasks/tasks.toml': listsFile(['b1', 'Board'], ['b2', 'Empty']) });
  const ws = await joined(base(), x);
  const view = open(ws, '#/lists/b2/edit');
  await view.remove();
  assert.equal(view.refused, undefined, view.said.join(' '));
  assert.doesNotMatch(x.text('tasks/tasks.toml'), /Empty/);
});

test('alerts: those of a restricted task are marked, waiting and coming', async () => {
  const { ws } = await world();
  const a = (id) => ({ alert: { key: id + '@', task: id, title: id, at: '2027-01-05T10:00:00Z' }, at: '2027-01-05T10:00:00Z' });
  const alerts = { view: () => ({ waiting: [a('x'), a('a')], coming: [a('x')], whose: 'mine', before: undefined, permission: 'none', periodic: false }) };
  const html = open(ws, '#/alerts', { alerts }).html;
  assert.equal((html.match(/class="badge folder"/g) || []).length, 2);
});

test('Problems: a field that one of the two does not have shows as a dash; a long one is whole, with where the two part', async () => {
  const long = 'n'.repeat(400), b = base({ [T('x')]: task('X', 'list = "1"\nnotes = "' + long + ' of the base"\n') });
  const x = boardFolder({ [T('x')]: task('X', 'list = "b1"\ndue = 2027-01-08\nnotes = "' + long + ' of the board"\n') });
  const html = open(await joined(b, x), '#/problems').html;
  assert.match(html, /<th scope="row">Due<\/th><td>2027-01-08<\/td><td>—<\/td>/);
  assert.match(html, /n{400} of the board<\/div>/); assert.match(html, /n{400} of the base<\/div>/);
  assert.match(html, /<th scope="row">Notes[^<]*<span class="muted">The two part at character 410\.<\/span>/);
  // one is the beginning of the other
  const c = base({ [T('x')]: task('X', 'list = "1"\nnotes = "' + long + '"\n') }), y = boardFolder({ [T('x')]: task('X', 'list = "b1"\nnotes = "' + long + '+"\n') });
  assert.match(open(await joined(c, y), '#/problems').html, /The two part at character 401\./);
});

// ---- the M9 audit (documentation/M9 Audit.md), by number

const chosen = (html, name = 'list') => { // what the browser would send of a select: the choice marked, else the first
  const sel = html.match(new RegExp('<select name="' + name + '"[\\s\\S]*?</select>'))[0];
  return (sel.match(/<option value="([^"]*)" selected/) || sel.match(/<option value="([^"]*)"/))[1];
};
const typed = (more) => Object.assign({ title: 'Secret', list: 'in:board', status: 'todo', priority: 'none', assignee: '', notes: 'secret' }, more);

// @relation(SEC-0008, scope=function)
test('audit 1: a form drawn again keeps the folder typed when it can\'t be used now, and nothing goes to the base', async () => {
  const states = {
    gone: async () => { const w = await world(); w.x.down = Object.assign(new Error('gone'), { code: 'gone' }); await w.ws.refresh(); return w; },
    'never read': async () => { const b = base(), x = boardFolder(); x.down = new Error('no'); return { b, x, ws: await joined(b, x) }; },
    'read-only': () => world({ readOnly: true }),
    detached: async () => { const w = await world(); await w.ws.detach('board'); return w; },
    'a plain folder': async () => { const b = base(); return { b, ws: (await joined(b)).base }; }
  };
  for (const [state, make] of Object.entries(states)) for (const list of ['in:board', 'b1']) {
    const { b, ws } = await make(), label = state + ' ' + list;
    const view = open(ws, '#/tasks/new', { typed: typed({ list }) });
    assert.equal(chosen(view.html), list, label);
    assert.doesNotMatch(view.html, /Kept in the data folder|undefined/, label);
    if (list === 'in:board' || (ws.model.folders.length > 0)) assert.match(view.html, /data-kept>[^<]*can't be (written|saved)|data-kept>[^<]*can&#39;t be (written|saved)|data-kept>That list/, label);
    if (state === 'read-only') assert.match(view.html, /To be kept in the restricted folder “Board”/, label);
    await view.send('task', typed({ list: chosen(view.html) }));
    assert.ok(view.refused, label); assert.deepEqual(b.writes, [], label);
    // a move with other changes
    const edit = open(ws, '#/tasks/a/edit', { typed: typed({ list }) });
    assert.equal(chosen(edit.html), list, label);
    await edit.send('task', typed({ list: chosen(edit.html) }));
    assert.ok(edit.refused, label); assert.deepEqual(b.writes, [], label);
  }
});

// @relation(SEC-0008, scope=function)
test('audit 1: the form of a new list keeps the folder typed too', async () => {
  for (const make of [() => world({ readOnly: true }), async () => { const w = await world(); await w.ws.detach('board'); return w; }, async () => { const b = base(); return { b, ws: (await joined(b)).base }; }]) {
    const { b, ws } = await make(), values = { name: 'Secret', colour: 'grey', folder: 'board' };
    const view = open(ws, '#/lists/new', { typed: values });
    assert.equal(chosen(view.html, 'folder'), 'board');
    assert.doesNotMatch(view.html, /undefined/);
    await view.send('list', values).catch((e) => { throw e; });
    assert.ok(['NotFound', 'RepoError'].includes(view.refused.name), String(view.refused)); assert.deepEqual(b.writes, []);
  }
});

test('audit 1: a form typed before the first folder was attached, or after the last one was detached, still means the data folder', async () => {
  const { ws } = await world();
  assert.equal(chosen(open(ws, '#/tasks/new', { typed: typed({ list: '' }) }).html), 'in:');
  assert.equal(chosen(open(await joined(base()), '#/tasks/new', { typed: typed({ list: 'in:' }) }).html), '');
});

test('audit 4: a copy that is only partly understood is said, and is not removed', async () => {
  const b = base({ [T('x')]: task('X', 'list = "1"\nsurprise = "only here"\n') }), x = boardFolder({ [T('x')]: task('X', 'list = "b1"\n') });
  const ws = await joined(b, x), html = open(ws, '#/problems').html;
  assert.doesNotMatch(html, /say the same|data-action="remove-copy"/);
  assert.match(html, /not all of <code>tasks\/items\/x\.toml<\/code> is understood/i);
  const p = open(ws, '#/problems');
  await p.act('remove-copy', { 'data-id': 'x', 'data-folder': '', 'data-print': '' });
  assert.ok(p.refused); assert.ok(b.text(T('x')));
});

test('audit 5: a task whose list is of another folder: its own folder is said, and a save without a change keeps all', async () => {
  for (const readOnly of [false, true]) {
    const b = base({ [T('q')]: task('Q', 'list = "b1"\n') }), x = boardFolder({ [T('z')]: task('Z', 'list = "1"\n') }), ws = await joined(b, x);
    if (readOnly) { x.fail = () => Object.assign(new Error('no'), { name: 'NotAllowedError' }); await ws.save([{ kind: 'task', id: 'x', data: Object.assign({}, ws.model.task.get('x'), { title: 'n' }) }], {}).catch(() => {}); x.fail = null; }
    for (const [id, words, list] of [['q', 'Kept in the data folder.', 'b1']].concat(readOnly ? [] : [['z', 'Kept in the restricted folder “Board”.', '1']])) {
      const view = open(ws, '#/tasks/' + id + '/edit'), before = [b.text(T('q')), x.text(T('z'))];
      assert.match(view.html, new RegExp(words)); assert.equal(chosen(view.html), list);
      const own = view.html.match(id === 'q' ? /<optgroup label="Data folder">[\s\S]*?<\/optgroup>/ : /<optgroup label="Restricted: Board">[\s\S]*?<\/optgroup>/)[0];
      assert.match(own, / selected>[^<]* \(of another folder\)</);
      await view.send('task', Object.assign(forms.valuesOf(ws.model, ws.model.task.get(id)), { list: chosen(view.html) }));
      assert.equal(view.refused, undefined); assert.deepEqual([b.text(T('q')), x.text(T('z'))], before);
    }
  }
});

test('audit 6: an address that asks for a list that is not offered starts with none', async () => {
  const { ws } = await world();
  for (const q of ['in:nope', 'nope', 'in:__proto__', '%3Cb%3E']) {
    const html = open(ws, '#/tasks/new?list=' + q).html;
    assert.equal(chosen(html), 'in:', q); assert.match(html, /Kept in the data folder\./, q); assert.doesNotMatch(html, /undefined/, q);
  }
  assert.equal(chosen(open(await joined(base()), '#/tasks/new?list=nope').html), '');
});

test('audit 7: Problems names the file that is not understood, also when it is that of the task shown', async () => {
  const b = base({ [T('x')]: task('X') }), x = boardFolder({ [T('x')]: 'title = \n' });
  const html = open(await joined(b, x), '#/problems').html;
  assert.match(html, /<code>Board: tasks\/items\/x\.toml<\/code> is not understood/);
  assert.doesNotMatch(html, /<code>tasks\/items\/x\.toml<\/code> is not understood/);
});

test('audit 27: no button to remove a copy while the folder of the task shown can\'t be read', async () => {
  const b = base({ [T('x')]: task('X') }), x = boardFolder({ [T('x')]: task('X') }), ws = await joined(b, x);
  assert.match(open(ws, '#/problems').html, /data-action="remove-copy"/);
  x.down = new Error('no'); await ws.refresh();
  assert.doesNotMatch(open(ws, '#/problems').html, /data-action="remove-copy"/);
});
