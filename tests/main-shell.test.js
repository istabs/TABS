// The shell (app/js/main.js) run under Node over a small stand-in of the document, with the real pure modules (router,
// who, errors, forms, html, return-to-core, repo, storage in memory, services) and stand-ins for the parts that need a
// browser (the dialog, the side panel's wiring, the folder chooser) and for the pages (one page that records what it is
// given). From ContractMgr2's main-shell.test.js. What needs a real browser (toasts as drawn, focus in a real <dialog>,
// the folder chooser) is walked by the acceptance tests and by the smoke run of the milestone.
// @relation(UI-0003, scope=file)
// @relation(UI-0014, scope=file)
// @relation(UI-0017, scope=file)
// @relation(UI-0019, scope=file)
// @relation(UI-0020, scope=file)
// @relation(UI-0021, scope=file)
// @relation(UI-0022, scope=file)
// @relation(UI-0032, scope=file)
// @relation(STO-0003, scope=file)
// @relation(STO-0005, scope=file)
// @relation(STO-0034, scope=file)
// @relation(STO-0035, scope=file)
// @relation(STO-0045, scope=file)
// @relation(STO-0047, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { texts } = require('./example.js');
const { MemoryStorage } = require('../app/js/storage.js');

const MAIN = fs.readFileSync(path.join(__dirname, '../app/js/main.js'), 'utf8');
const H = require('../app/js/ui/html.js');
const tick = () => new Promise((r) => setTimeout(r, 0));
async function settle() { for (let i = 0; i < 20; i++) await tick(); }

class El {
  constructor(tag, id) {
    this.tagName = String(tag || 'div').toUpperCase(); this.id = id || ''; this.hidden = false; this.className = ''; this.title = '';
    this.attrs = {}; this.kids = []; this._html = ''; this.events = []; this.parent = null; this._outer = null;
    const cls = new Set();
    this.classList = { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) };
    this.style = { setProperty: (k, v) => { this.style[k] = v; } };
  }
  set innerHTML(t) { this._html = String(t); this.kids = []; }
  get innerHTML() { return this._html + this.kids.map((k) => k.outerHTML).join(''); }
  set textContent(t) { this._html = String(t); this.kids = []; }
  get textContent() { return this.innerHTML.replace(/<[^>]*>/g, ''); }
  get outerHTML() { return this._outer !== null ? this._outer : this.innerHTML; }
  get firstChild() { const n = new El('p'); n._outer = this._html; return n; }
  appendChild(n) { n.parent = this; this.kids.push(n); return n; }
  remove() { if (this.parent) this.parent.kids = this.parent.kids.filter((k) => k !== this); }
  dispatchEvent(ev) { this.events.push(ev); return true; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getBoundingClientRect() { return { height: 52 }; }
  removeAttribute(k) { delete this.attrs[k]; }
  contains(n) { return !!n && n.inView === true; }
  querySelector(q) { return this.find ? this.find(q)[0] || null : null; }
  querySelectorAll(q) { return this.find ? this.find(q) : []; }
}

// A target of a click or of a change: an element with these attributes (`data-action`, `data-confirm`, `href`).
function target(attrs, tag) {
  return {
    tagName: tag || 'BUTTON', attrs, value: attrs.value,
    getAttribute: (k) => (k in attrs ? attrs[k] : null), hasAttribute: (k) => k in attrs,
    matches: (sel) => (tag === 'SELECT' && 'data-who' in attrs && sel === 'select[data-who]') || (tag === 'INPUT' && 'data-action' in attrs && sel.startsWith('input[data-action]')),
    closest(sel) {
      if (sel === 'a[href]') return 'href' in attrs ? this : null;
      if (sel === '[data-action]') return 'data-action' in attrs ? this : null;
      return null;
    }
  };
}
// A form of the view: `data-form` name, its fields {name: value now, or [value drawn, value now]}, more attributes.
function formEl(name, fields, more) {
  const attrs = Object.assign({ 'data-form': name }, more);
  return {
    tagName: 'FORM', attrs, elements: Object.entries(fields || {}).map(([n, v]) => Object.assign({ name: n, type: 'text', tagName: 'INPUT' },
      Array.isArray(v) ? { defaultValue: v[0], value: v[1] } : { defaultValue: v, value: v })),
    matches: (sel) => sel === 'form[data-form]', getAttribute: (k) => (k in attrs ? attrs[k] : null), hasAttribute: (k) => k in attrs,
    closest: (sel) => (sel.startsWith('#view form[data-form]') && !(name === 'table-filter' && sel.includes(':not([data-form="table-filter"])')) && !('data-keep' in attrs && sel.includes(':not([data-keep])')) ? {} : null)
  };
}

// The shell started over `files` ({path: text}), as a demonstration when `demo`, else on the start view.
async function shell(files, opts = {}) {
  const ids = {};
  for (const id of ['view', 'messages', 'banner', 'update', 'version', 'main-nav', 'tenant', 'who', 'problems-link', 'nav-today', 'bell', 'bell-count']) ids[id] = new El('div', id);
  const header = new El('header');
  const body = new El('body'), root = new El('html');
  const docListeners = {}, winListeners = {};
  const on = (map) => (type, fn) => { (map[type] = map[type] || []).push(fn); };
  const fire = (map) => async (type, ev = {}) => {
    const e = Object.assign({ type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } }, ev);
    await Promise.all((map[type] || []).map((fn) => fn(e)));
    await settle();
    return e;
  };
  const document = {
    getElementById: (id) => ids[id] || null, createElement: (tag) => new El(tag), addEventListener: on(docListeners),
    activeElement: null,
    querySelector: (q) => (q === 'header.top' ? header : q === 'dialog[open]' ? (w.dialogOpen ? {} : null) : null),
    body, documentElement: root, title: '', visibilityState: 'visible', hasFocus: () => true, contains: () => true
  };
  const session = {}, local = Object.assign({}, opts.local);
  const store = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: (k) => { delete o[k]; } });
  const waited = [], conflicts = [], choices = [], asked = [], askedOptions = [], answers = [], scrolls = [], log = [], reopened = [], reloads = [];
  const intervals = [], closed = [], hold = { on: false, end: null, closes: true }; // a question left open
  const opened = {}, storage = opts.storage || new MemoryStorage(files, 'example');
  if (opts.readOnly) storage.readOnly = true;
  const panel = { reopen: (url, o) => { reopened.push(url); log.push('reopen ' + url); return true; }, state: () => null, close() {} };
  const pageCalls = [], picks = [];
  const behaviour = { action: null, form: null, render: null };
  const generic = {
    title: (ctx) => ctx.route.name,
    render(ctx) { pageCalls.push({ name: ctx.route.name, url: ctx.route.url, ctx }); return behaviour.render ? behaviour.render(ctx) : H.html`<p>${ctx.route.name}</p>`; },
    actions: { act: (ctx, el) => (behaviour.action ? behaviour.action(ctx, el) : null) },
    forms: { f: (ctx, values, form) => (behaviour.form ? behaviour.form(ctx, values, form) : null) }
  };
  const TABS = {
    version: '9.9.9',
    build: 'x', taskStatus: require('../app/js/domain/tasks/status.js'), demoDates: opts.shift ? require('../app/js/domain/tasks/demo-dates.js') : { shift: (f) => f },
    html: H, router: require('../app/js/ui/router.js'), who: require('../app/js/ui/who.js'), errors: require('../app/js/ui/errors.js'),
    forms: require('../app/js/ui/forms.js'), repo: require('../app/js/repo.js'), names: require('../app/js/domain/names.js'),
    services: { common: require('../app/js/services/common.js'), tasks: require('../app/js/services/tasks.js') },
    dialog: { close: () => { closed.push(1); if (hold.end && hold.closes) hold.end(null); }, confirm: (text, o) => { asked.push(text); askedOptions.push(o || null); if (hold.on) return new Promise((r) => { hold.end = (v) => { hold.end = null; r(v === true); }; }); return Promise.resolve(answers.length ? answers.shift() : false); }, conflict: (text, overwrite) => { conflicts.push([text, overwrite]); waited.push(body.classList.contains('working')); if (hold.on) return new Promise((r) => { hold.end = (v) => { hold.end = null; r(v); }; }); return Promise.resolve(choices.length ? choices.shift() : null); } },
    detailPanel: { wire: () => (opts.panel ? panel : null), layout: () => '', bar: () => H.html`` },
    folders: { load: () => Promise.resolve(opts.remembered ? [opts.remembered] : []), pick: () => { picks.push(1); return Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })); }, permission: () => Promise.resolve('prompt') },
    storage: { canPick: opts.canPick !== false, demoStorage: (d) => { Object.assign(opened, d.files); return storage; }, MemoryStorage },
    exampleData: { files }, alerts: require('../app/js/alerts.js'),
    pages: { placeholder: generic, notfound: generic, constructor: generic }
  };
  let hashNow = opts.hash || '';
  const location = { get hash() { return hashNow; }, set hash(h) { hashNow = h; if (w.auto) fire(winListeners)('hashchange'); }, search: opts.demo === false ? '' : '?demo', pathname: '/index.html', href: '', reload: () => reloads.push(1) };
  const w = {
    TABS, ReturnToCore: require('../app/js/return-to-core.js'), document, location, history: { scrollRestoration: 'auto' },
    sessionStorage: store(session), localStorage: store(local), setInterval: (fn, ms) => { intervals.push([fn, ms]); }, scrollY: 0, innerWidth: 1400,
    scrollTo: (x, y) => { scrolls.push(y); log.push('scroll ' + y); }, addEventListener: on(winListeners),
    CustomEvent, URLSearchParams, console, setTimeout: (fn, ms) => setTimeout(fn, ms).unref(), clearTimeout, Promise, dialogOpen: false, auto: false
  };
  w.window = w;
  if (opts.top) w.top = opts.top === 'self' ? w : opts.top;
  vm.runInNewContext(MAIN, w);
  await settle();
  const messages = () => ids.messages.kids.map((k) => k.outerHTML);
  return {
    w, ids, TABS, hold, closed, key: () => fire(docListeners)('keydown'), body, root, storage, asked, askedOptions, answers, scrolls, log, reopened, reloads, pageCalls, behaviour, messages,
    updateReady: () => fire(docListeners)('tabs-update'),
    click: (attrs) => fire(docListeners)('click', { target: target(attrs), button: 0 }),
    submit: (form) => fire(docListeners)('submit', { target: form }),
    input: (form) => fire(docListeners)('input', { target: form }),
    hash: (h) => { location.hash = h; return fire(winListeners)('hashchange'); },
    unload: () => fire(winListeners)('beforeunload'), change: (attrs, tag) => fire(docListeners)('change', { target: target(attrs, tag) }), conflicts, waited, choices, opened, location, session, local,
    focus: () => fire(winListeners)('focus'),
    minute: async () => { intervals.forEach(([fn]) => fn()); await settle(); }, intervals,
    last: () => pageCalls[pageCalls.length - 1]
  };
}

const T1 = 'tasks/items/1.toml';
const outside = (s, p, from, to) => { s.storage.files[p] = { text: s.storage.files[p].text.replace(from, to), lastModified: ++s.storage.clock }; };
const plain = (x) => JSON.parse(JSON.stringify(x));
const S = require('../app/js/services/tasks.js');
const C = require('../app/js/services/common.js');
const E = require('../app/js/repo.js').RepoError;
// The page of a task's form: it asks for the text it is drawn from, and saves with it.
function taskForm(s, id) {
  s.behaviour.render = (ctx) => { ctx.seen('task', id); return H.html`<p>form</p>`; };
  s.behaviour.form = async (ctx, values) => {
    const t = await ctx.run((repo) => S.save_task(repo, ctx.actor, id, values, ctx.seen('task', id)), { form: 'f', values, fields: ['title', 'notes'] });
    if (t) ctx.done('Saved.', '#/tasks');
  };
}

// ---- the menubar, the banner, the start view

// @relation(UI-0020, scope=function)
test('menubar: the organisation or the folder, the folder in its title, no problems link, the entry of the view marked', async () => {
  const s = await shell(texts());
  assert.equal(s.ids.tenant.textContent, 'Ministério Exemplo');
  assert.equal(s.ids.tenant.title, 'Data folder: example');
  assert.equal(s.ids['main-nav'].hidden, false);
  assert.equal(s.ids.who.hidden, false);
  assert.equal(s.ids['problems-link'].hidden, true);
  assert.equal(s.w.document.title, 'today · Ministério Exemplo');
  const none = await shell({});
  assert.equal(none.ids.tenant.textContent, 'example');
  assert.equal(none.w.document.title, 'today · example');
  const hostile = await shell({ 'settings.toml': 'schema = 1\norganisation = "<img src=x>"\n' });
  assert.equal(hostile.ids.tenant.title, 'Data folder: example');
  const links = ['#/', '#/tasks', '#/settings'].map((h) => { const a = new El('a'); a.attrs.href = h; return a; });
  s.ids['main-nav'].find = () => links;
  const marked = () => links.filter((a) => a.attrs['aria-current'] === 'page').map((a) => a.attrs.href);
  await s.hash('#/tasks/1/edit'); assert.deepEqual(marked(), ['#/tasks']);
  await s.hash('#/'); assert.deepEqual(marked(), ['#/']);
  await s.hash('#/people'); assert.deepEqual(marked(), []);
  await s.hash('#/tasks/a/b/c'); assert.deepEqual(marked(), [], 'no page, no entry');
});

// @relation(UI-0031, scope=function)
test('menubar: how many tasks to do now, of the person chosen and of nobody; again after a change and with the clock', async () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const task = (due, more) => 'schema = 1\ntitle = "T"\ndue = ' + due + '\n' + (more || '');
  const base = { 'people.toml': texts()['people.toml'], 'settings.toml': 'schema = 1\ntime_zone = "UTC"\n' };
  const nav = (s) => s.ids['nav-today'].innerHTML;
  assert.equal(nav(await shell(base)), 'Today', 'nothing to do, nothing shown');
  const files = Object.assign({}, base, { 'tasks/items/a.toml': task(day(-1), 'assignee = "1"\n'), 'tasks/items/b.toml': task(day(0)),
    'tasks/items/c.toml': task(day(0), 'assignee = "2"\n'), 'tasks/items/d.toml': task(day(3)), 'tasks/items/e.toml': task(day(-1), 'archived = true\n') });
  const s = await shell(files);
  assert.equal(nav(s), 'Today <span class="badge overdue" title="1 overdue, 2 due today">3</span>', 'nobody chosen: every task');
  await s.change({ 'data-who': '', value: '2' }, 'SELECT');
  assert.equal(nav(s), 'Today <span class="badge" title="0 overdue, 2 due today">2</span>');
  s.behaviour.action = async (ctx) => { if (await ctx.run((repo) => S.complete_task(repo, ctx.actor, 'b'))) ctx.done('Done.'); };
  await s.click({ 'data-action': 'act' });
  assert.match(nav(s), />1<\/span>/);
  s.w.TABS.shell.repo.clock = () => Date.now() + 864e5; // tomorrow
  await s.focus();
  assert.match(nav(s), /class="badge overdue" title="1 overdue, 0 due today">1</);
});

// @relation(STO-0033, scope=function)
// @relation(STO-0007, scope=function)
test('menubar: who box offers the people, selects the one chosen and says the role; the choice is kept per folder', async () => {
  const f = texts();
  for (const [id, role] of [['1', 'Administrator'], ['2', 'Editor'], ['3', 'Viewer']]) {
    const s = await shell(f, { local: { 'tabs.whoami.demo': id } }), box = s.ids.who.innerHTML;
    assert.match(box, /^<select data-who aria-label="Who am I\?"/);
    assert.match(box, new RegExp('<option value="' + id + '" selected>'), id);
    assert.equal((box.match(/ selected>/g) || []).length, 1, id);
    assert.match(box, new RegExp('</select> · ' + role + '$'), id);
    assert.equal(s.last().ctx.can.edit, id !== '3');
  }
  // the demonstration starts as an administrator; the choice of another folder is not this one's
  const s = await shell(f, { local: { 'tabs.whoami.folder:x': '3' } });
  assert.match(s.ids.who.innerHTML, /· Administrator$/);
  await s.change({ 'data-who': '', value: '2' }, 'SELECT');
  assert.equal(s.local['tabs.whoami.demo'], '2');
  assert.equal(s.last().ctx.actor.person, '2');
  assert.equal(s.last().ctx.redraw, true);
  await s.change({ 'data-who': '', value: '' }, 'SELECT');
  assert.equal('tabs.whoami.demo' in s.local, false);
  assert.match(s.ids.who.innerHTML, /<option value="" selected>Who am I\?<\/option>/);
  assert.deepEqual(plain(s.last().ctx.can), { edit: false, admin: false });
});

// @relation(STO-0034, scope=function)
test('menubar: files the application could not use give the problems link, counted, errors marked', async () => {
  const s = await shell(Object.assign(texts(), { 'tasks/items/zz.toml': 'schema = 1\nthis is not toml' }));
  const link = s.ids['problems-link'];
  assert.equal(link.hidden, false);
  assert.equal(link.textContent, '⚠ 1 problem');
  assert.equal(link.className, 'problems-link has-errors');
  assert.equal(link.title, '1 error, 0 warnings in the data folder');
  const w = await shell({ 'tasks/items/1.toml': 'schema = 1\ntitle = "x"\nstart = 2027-01-02\ndue = 2027-01-01\nlist = "9"\n' });
  assert.equal(w.ids['problems-link'].className, 'problems-link');
  assert.equal(w.ids['problems-link'].textContent, '⚠ 2 problems');
});

// @relation(STO-0005, scope=function)
// @relation(STO-0004, scope=function)
test('the banner: the demonstration with the way out, a folder open for reading only, none for a folder', async () => {
  const s = await shell(texts());
  assert.match(s.ids.banner.innerHTML, /<p class="banner demo" role="note"><strong>Demonstration\.<\/strong> The example data, in memory/);
  assert.match(s.ids.banner.innerHTML, /<a href="\?">Leave the demonstration<\/a>/);
  assert.equal((await shell(texts(), { demo: false })).ids.banner.innerHTML, '');
  const ro = await shell(texts(), { readOnly: true });
  assert.deepEqual(plain(ro.last().ctx.can), { edit: false, admin: false }, 'an administrator changes nothing here');
  assert.match(ro.ids.who.innerHTML, /· Administrator · read only$/);
});

// @relation(STO-0046, scope=function)
test('the demonstration opens the example with its dates moved to today', async () => {
  const s = await shell(texts(), { shift: true });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());
  assert.match(s.opened['tasks/items/2.toml'], new RegExp('^due = ' + today + '$', 'm'));
});

// @relation(UI-0020, scope=function)
// @relation(STO-0003, scope=function)
test('the start view: the menubar hidden, Choose a folder, the last one offered and not opened, the demonstration, the version', async () => {
  const s = await shell(texts(), { demo: false });
  const v = s.ids.view.innerHTML;
  for (const id of ['main-nav', 'tenant', 'who']) assert.equal(s.ids[id].hidden, true, id);
  assert.match(v, /<button type="button" data-action="choose-folder">Choose a folder…<\/button>/);
  assert.match(v, /<a href="\?demo">Try it with the example data<\/a>/);
  assert.match(v, /Version 9\.9\.9\./);
  assert.equal(s.ids.version.textContent, 'v9.9.9'); // @relation(UI-0030, scope=line)
  assert.doesNotMatch(v, /reopen-folder/);
  const known = { key: 'k1', name: 'Tarefas <2027>', handle: {} };
  const r = await shell(texts(), { demo: false, remembered: known });
  assert.match(r.ids.view.innerHTML, /<button type="button" class="default" data-action="reopen-folder">Reopen folder “Tarefas &lt;2027&gt;”<\/button>/);
  assert.match(r.ids.view.innerHTML, /Choose another folder…/);
  assert.equal(r.ids['main-nav'].hidden, true, 'not opened');
  const ro = await shell(texts(), { demo: false, canPick: false, remembered: known });
  assert.match(ro.ids.view.innerHTML, /<input type="file" webkitdirectory multiple hidden data-change="open-files">/);
  assert.doesNotMatch(ro.ids.view.innerHTML, /reopen-folder/);
});

// @relation(STO-0037, scope=function)
test('a folder that can\'t be read goes back to the start view, with the reason, escaped', async () => {
  const storage = new MemoryStorage({}, '<b>x');
  storage.list = () => Promise.reject(new Error('refused <i>'));
  const s = await shell({}, { storage });
  assert.match(s.ids.view.innerHTML, /<p class="msg error">The folder &quot;&lt;b&gt;x&quot; could not be read: refused &lt;i&gt;<\/p>/);
  assert.equal(s.ids['main-nav'].hidden, true);
});

// @relation(UI-0017, scope=function)
test('the menubar publishes its height for what sticks below it', async () => {
  assert.equal((await shell(texts())).root.style['--top-h'], '52px');
});

// ---- messages (UI-0003, UI-0033)

// @relation(UI-0003, scope=function)
test('messages: a confirmation is handed to toast.js; an error stays until the next action or view; hostile text is text', async () => {
  const s = await shell(texts());
  s.behaviour.action = (ctx) => ctx.run(() => { throw C.ServiceError('Refused <b>here</b>.', { blockers: Array.from(ctx.model.tasks).slice(0, 1) }); });
  await s.click({ 'data-action': 'act' });
  assert.deepEqual(s.messages(), ['<p class="msg error" role="status">Refused &lt;b&gt;here&lt;/b&gt;. Change it in: <a href="#/tasks/1/edit">Preparar a reunião com o fornecedor</a></p>']);
  assert.equal(s.ids.messages.events.filter((e) => e.type === 'htmx:afterSwap' && e.bubbles).length, 1, 'toast.js is told');
  s.behaviour.action = (ctx) => ctx.run(async () => { ctx.done('Saved it.'); });
  await s.click({ 'data-action': 'act' });
  assert.deepEqual(s.messages(), ['<p class="msg success" role="status">Saved it.</p>'], 'the error of the last action is gone');
  await s.hash('#/tasks');
  assert.deepEqual(s.messages(), []);
});

// @relation(UI-0021, scope=function)
test('a delete held back by many records names twenty and says how many more', async () => {
  const s = await shell(texts()), t = s.last().ctx.model.tasks[0];
  s.behaviour.action = (ctx) => ctx.run(() => { throw C.ServiceError('Used.', { blockers: Array(23).fill(t) }); });
  await s.click({ 'data-action': 'act' });
  assert.equal((s.messages()[0].match(/<a /g) || []).length, 20);
  assert.match(s.messages()[0], / and 3 more<\/p>$/);
});

// @relation(UI-0033, scope=function)
// @relation(TSK-0011, scope=function)
test('Undo: offered with the confirmation, works after another action, and only once', async () => {
  const s = await shell(texts());
  const complete = (id) => async (ctx) => {
    const r = await ctx.run((repo) => S.complete_task(repo, ctx.actor, id));
    if (r) ctx.done('Completed.', null, 'success', { label: 'Undo', run: async (c) => { if (await c.run((repo) => S.undo_complete(repo, c.actor, r.undo))) c.done('Undone.'); } });
  };
  const status = (id) => s.w.TABS.shell.repo.model.task.get(id).status;
  s.behaviour.action = complete('1');
  await s.click({ 'data-action': 'act' });
  const n = /data-action="offer" data-offer="(\d+)">Undo<\/button><\/p>$/.exec(s.messages()[0])[1];
  s.behaviour.action = complete('2');
  await s.click({ 'data-action': 'act' });
  assert.deepEqual([status('1'), status('2')], ['done', 'done']);
  await s.click({ 'data-action': 'offer', 'data-offer': n });
  assert.deepEqual([status('1'), status('2')], ['doing', 'done']);
  const drawn = s.pageCalls.length;
  for (const k of [n, '999', 'constructor']) await s.click({ 'data-action': 'offer', 'data-offer': k });
  assert.equal(s.pageCalls.length, drawn, 'a second press, or a number nobody gave, does nothing');
});

// ---- refusals

// @relation(UI-0021, scope=function)
test('a refused form is drawn again with what was typed, and an error no field shows is said in the page', async () => {
  const s = await shell(texts(), { hash: '#/tasks/new' });
  s.behaviour.form = (ctx, values) => ctx.run(() => { throw C.formError({ title: ['This field is required.'], repeat: ['Something else is wrong.'] }); }, { form: 'f', values, fields: ['title'] });
  await s.submit(formEl('f', { title: '', notes: 'typed' }));
  const ctx = s.last().ctx;
  assert.deepEqual(plain(ctx.fill('f', { title: 'stored', notes: 'stored' })), { title: '', notes: 'typed' });
  assert.deepEqual(plain(ctx.errors('f')), { title: ['This field is required.'], repeat: ['Something else is wrong.'] });
  assert.deepEqual(plain(ctx.fill('other', { a: 1 })), { a: 1 }, 'another form of the page is its own');
  assert.deepEqual(plain(ctx.errors('other')), {});
  assert.deepEqual(s.messages(), ['<p class="msg error" role="status">Something else is wrong.</p>'], 'the field shows its own');
  // it is something to lose; a new view, once agreed, forgets it
  s.answers.push(true);
  s.w.auto = true;
  await s.click({ href: '#/tasks' });
  assert.equal(s.asked.length, 1);
  assert.equal(s.last().name, 'tasks:list');
  assert.equal(s.last().ctx.form, null);
});

// @relation(STO-0045, scope=function)
// @relation(STO-0044, scope=function)
test('a form is compared with the text it was drawn from, also after it was refused and the folder read again', async () => {
  const s = await shell(texts(), { hash: '#/tasks/1/edit' });
  taskForm(s, '1');
  await s.hash('#/tasks/1/edit');
  await s.submit(formEl('f', { title: ['Old', ''], notes: 'n' })); // refused: no title
  assert.equal(s.conflicts.length, 0);
  outside(s, T1, /^priority = .*$/m, 'priority = "low"');
  await s.w.TABS.shell.repo.refresh(); // read by another action: the form still shows the older record
  await s.submit(formEl('f', { title: ['', 'Mine'], notes: 'n' }));
  assert.equal(s.conflicts.length, 1);
  assert.equal(s.conflicts[0][1], true, 'one task: it may be overwritten');
  assert.match(s.storage.files[T1].text, /priority = "low"/, 'Cancel: nothing is written');
  s.choices.push('overwrite');
  await s.submit(formEl('f', { title: ['', 'Mine'], notes: 'n' }));
  assert.match(s.storage.files[T1].text, /^title = "Mine"$/m);
  assert.equal(s.location.hash, '#/tasks');
});

// @relation(STO-0044, scope=function)
test('overwrite is offered, and done, only when the conflict allows it', async () => {
  const s = await shell(texts());
  let forced = 0;
  s.behaviour.action = (ctx) => ctx.run((repo) => { if (repo !== ctx.repo) forced++; throw E('conflict', 'changed', { paths: ['people.toml'], overwrite: false }); });
  s.choices.push('overwrite');
  await s.click({ 'data-action': 'act' });
  assert.deepEqual(plain(s.conflicts), [['changed', false]]);
  assert.deepEqual(s.waited, [false], 'while the person is asked, nothing is working');
  assert.equal(forced, 0);
});

// @relation(UI-0032, scope=function)
test('Reload shows the record as it is now, and what the person had changed is one click away, their fields only', async () => {
  const s = await shell(texts(), { hash: '#/tasks/2/edit' });
  taskForm(s, '2');
  await s.hash('#/tasks/2/edit');
  outside(s, 'tasks/items/2.toml', /^notes = .*$/m, 'notes = "theirs"');
  s.choices.push('reload');
  await s.submit(formEl('f', { title: ['Rever a proposta de renovação', 'Mine'], notes: 'old notes' }));
  assert.equal(s.last().ctx.form, null, 'the record as it is now');
  assert.match(s.messages()[0], /^<p class="msg warning" role="status">The folder was read again; your change was not saved\. <button type="button" data-action="offer" data-offer="\d+">Put back what I typed<\/button><\/p>$/);
  await s.click({ 'data-action': 'offer', 'data-offer': /data-offer="(\d+)"/.exec(s.messages()[0])[1] });
  const values = plain(s.last().ctx.fill('f', { title: 'stored', notes: 'theirs' }));
  assert.deepEqual(values, { title: 'Mine', notes: 'theirs' });
  // saved now without a question: the form was drawn from the text as it is
  await s.submit(formEl('f', { title: 'Mine', notes: 'theirs' }));
  assert.equal(s.conflicts.length, 1);
  assert.match(s.storage.files['tasks/items/2.toml'].text, /^title = "Mine"$/m);
  assert.match(s.storage.files['tasks/items/2.toml'].text, /^notes = "theirs"$/m);
});

// @relation(UI-0032, scope=function)
test('Reload after a second refusal still knows what was changed before the first; an action has nothing to put back', async () => {
  const s = await shell(texts(), { hash: '#/tasks/2/edit' });
  taskForm(s, '2');
  await s.hash('#/tasks/2/edit');
  await s.submit(formEl('f', { title: ['Rever', ''], notes: ['old', 'mine'] })); // refused: the form now shows what was typed
  outside(s, 'tasks/items/2.toml', 'priority = "urgent"', 'priority = "low"');
  s.choices.push('reload');
  await s.submit(formEl('f', { title: ['', 'New'], notes: 'mine' })); // notes unchanged since the refusal
  await s.click({ 'data-action': 'offer', 'data-offer': /data-offer="(\d+)"/.exec(s.messages()[0])[1] });
  assert.deepEqual(plain(s.last().ctx.fill('f', {})), { title: 'New', notes: 'mine' });
  const a = await shell(texts());
  outside(a, T1, 'priority = "high"', 'priority = "low"');
  a.behaviour.action = (ctx) => ctx.run((repo) => S.complete_task(repo, ctx.actor, '1'));
  a.choices.push('reload');
  await a.click({ 'data-action': 'act' });
  assert.deepEqual(a.messages(), ['<p class="msg info" role="status">The folder was read again; your change was not saved.</p>']);
});

// @relation(STO-0043, scope=function)
// @relation(STO-0020, scope=function)
test('blocked with the folder read again, and written in part: drawn again with what was typed; a file to fix: not drawn again', async () => {
  for (const [err, again] of [[E('blocked', 'm', { changed: true }), true], [E('blocked', 'm', { busy: true }), true], [E('partial', 'm'), true], [E('blocked', 'm'), false], [E('write', 'm'), false]]) {
    const s = await shell(texts(), { hash: '#/tasks/1/edit' });
    s.behaviour.form = (ctx, values) => ctx.run(() => { throw err; }, { form: 'f', values, fields: ['title'] });
    const drawn = s.pageCalls.length;
    await s.input(formEl('f', { title: 'typing' }));
    await s.submit(formEl('f', { title: ['a', 'typed'] }));
    assert.equal(s.pageCalls.length > drawn, again, err.code);
    if (again) assert.deepEqual(plain(s.last().ctx.fill('f', { title: 'a' })), { title: 'typed' });
    assert.deepEqual(s.messages(), ['<p class="msg error" role="status">m</p>'], err.code);
    assert.equal(s.w.TABS.shell.dirty, true, 'still something to lose');
  }
});

// @relation(STO-0037, scope=function)
test('the folder gone: said, with the way to choose it again', async () => {
  const s = await shell(texts());
  s.behaviour.action = (ctx) => ctx.run(() => { throw E('gone', 'No longer there.'); });
  await s.click({ 'data-action': 'act' });
  assert.match(s.messages()[0], /No longer there\. Nothing was saved\. <button type="button" data-action="choose-folder">Choose the folder again…<\/button><\/p>$/);
});

test('a page that asks for ctx.seen only when the form is sent is told of its mistake; one that fails to draw says so', async () => {
  const s = await shell(texts());
  let said;
  s.behaviour.action = (ctx) => { try { ctx.seen('task', '1'); } catch (e) { said = e.message; } };
  await s.click({ 'data-action': 'act' });
  assert.match(said, /did not ask for ctx\.seen\(task:1\)/);
  const log = s.w.console;
  s.w.console = { error() {} };
  s.behaviour.render = () => { throw new Error('<b>broken'); };
  await s.hash('#/tasks');
  assert.match(s.ids.view.innerHTML, /This page could not be shown<\/h1><p class="msg error">&lt;b&gt;broken<\/p>/);
  s.w.console = log;
});

// ---- one action at a time (UI-0034)

// @relation(UI-0034, scope=function)
test('while an action runs: the page says so, a second press is dropped, a box ticked waits its turn', async () => {
  const s = await shell(texts());
  const ran = []; let end;
  s.behaviour.action = (ctx, el) => ctx.run(async () => { ran.push(el.getAttribute('n')); if (ran.length === 1) await new Promise((r) => { end = r; }); });
  const first = s.click({ 'data-action': 'act', n: '1' });
  await settle();
  assert.equal(s.body.classList.contains('working'), true);
  assert.equal(s.ids.view.attrs['aria-busy'], 'true');
  await s.click({ 'data-action': 'act', n: '2' });
  const third = s.change({ 'data-action': 'act', n: '3' }, 'INPUT'), fourth = s.change({ 'data-action': 'act', n: '4' }, 'INPUT');
  await settle();
  assert.deepEqual(ran, ['1']);
  end();
  await Promise.all([first, third, fourth]);
  assert.deepEqual(ran.sort(), ['1', '3', '4']);
  assert.equal(s.body.classList.contains('working'), false);
  assert.equal(s.ids.view.attrs['aria-busy'], 'false');
  // a refused tick: the page is drawn again as it is saved
  const drawn = s.pageCalls.length;
  s.behaviour.action = (ctx) => ctx.run(() => { throw C.ServiceError('No.'); });
  await s.change({ 'data-action': 'act' }, 'INPUT');
  assert.equal(s.pageCalls.length, drawn + 1);
});

test('an action that ends after the person left the view does not take them back', async () => {
  const s = await shell(texts(), { hash: '#/tasks/1/edit' });
  let end;
  s.behaviour.form = async (ctx) => { if (await ctx.run(() => new Promise((r) => { end = r; }))) ctx.done('Saved.', '#/tasks'); };
  const sent = s.submit(formEl('f', { title: 'x' }));
  await settle();
  await s.hash('#/people/new');
  await s.input(formEl('f', { ref: 'typing' }));
  const drawn = s.pageCalls.length;
  end();
  await sent;
  assert.equal(s.location.hash, '#/people/new');
  assert.equal(s.pageCalls.length, drawn, 'not drawn over what is typed');
  assert.match(s.messages()[0], /Saved\./);
  assert.equal(s.w.TABS.shell.dirty, true);
});

// ---- questions before acting (UI-0022, UI-0032)

// @relation(UI-0022, scope=function)
test('data-confirm: an action or a form is asked first; "no" does nothing, "yes" goes on', async () => {
  const s = await shell(texts());
  let acted = 0, sent = 0;
  s.behaviour.action = () => { acted++; };
  s.behaviour.form = () => { sent++; };
  for (const answer of [false, true]) {
    s.answers.push(answer, answer);
    await s.click({ 'data-action': 'act', 'data-confirm': 'Delete this record?' });
    await s.submit(formEl('f', {}, { 'data-confirm': 'Delete this list?' }));
    assert.deepEqual([acted, sent], answer ? [1, 1] : [0, 0]);
  }
  assert.deepEqual(s.asked, ['Delete this record?', 'Delete this list?', 'Delete this record?', 'Delete this list?']);
  await s.click({ 'data-action': 'act' });
  await s.submit(formEl('f', {}));
  assert.equal(s.asked.length, 4, 'nothing asked without data-confirm');
  for (const name of ['constructor', 'toString', 'nothing']) { await s.click({ 'data-action': name }); await s.submit(formEl(name, {})); }
  assert.deepEqual([acted, sent], [2, 2]);
});

// @relation(UI-0032, scope=function)
test('a form being typed in: a link, who I am, closing the folder or the page ask first; the filter and quick add do not', async () => {
  const s = await shell(texts(), { hash: '#/tasks/1/edit' });
  s.w.auto = true;
  assert.equal((await s.unload()).defaultPrevented, false);
  await s.input(formEl('table-filter', { q: 'a' }));
  await s.input(formEl('quick', { line: 'a' }, { 'data-keep': '' }));
  assert.equal(s.w.TABS.shell.dirty, false);
  await s.input(formEl('f', { title: 'typing' }));
  assert.equal((await s.unload()).defaultPrevented, true);
  const link = await s.click({ href: '#/tasks' });
  assert.equal(link.defaultPrevented, true);
  await s.change({ 'data-who': '', value: '3' }, 'SELECT');
  await s.click({ 'data-action': 'close-folder' });
  await s.click({ 'data-action': 'choose-folder' });
  assert.deepEqual(s.asked, ['leaving this page', 'changing who you are', 'closing the folder', 'choosing another folder'].map((x) => 'The form has changes that are not saved: ' + x + ' loses them.'));
  assert.equal(s.location.hash, '#/tasks/1/edit');
  assert.equal(s.w.TABS.shell.who, '1');
  assert.equal(s.location.href, '');
  // a link opened in another tab leaves nothing
  await s.click({ href: '#/tasks' }); // asked again: "no"
  s.answers.push(true);
  await s.click({ href: '#/tasks' });
  assert.equal(s.last().name, 'tasks:list');
  assert.equal(s.w.TABS.shell.dirty, false);
  await s.click({ 'data-action': 'close-folder' });
  assert.equal(s.location.href, '?', 'the demonstration is left without a question');
});

// ---- navigation (UI-0019, UI-0014)

// @relation(UI-0019, scope=function)
test('a new address draws its view, scrolled to the top; a name of every object is no page', async () => {
  const s = await shell(texts(), { hash: '#/' });
  assert.equal(s.last().name, 'today');
  s.scrolls.length = 0;
  await s.hash('#/tasks/12');
  assert.equal(s.last().name, 'tasks:detail');
  assert.equal(s.last().ctx.route.params.id, '12');
  assert.deepEqual(s.scrolls, [0]);
  for (const h of ['#/nothing', '#/tasks/..%2f', '#/constructor']) { await s.hash(h); assert.equal(s.last().name, 'notfound', h); }
});

// @relation(UI-0019, scope=function)
test('a filter goes to the address, and what is emptied leaves it', async () => {
  const s = await shell(texts(), { hash: '#/tasks?list=2&sort=due&page=3' });
  await s.submit(formEl('table-filter', { q: 'relatório & "x"', list: '' }));
  assert.equal(s.location.hash, '#/tasks?sort=due&q=relat%C3%B3rio+%26+%22x%22');
});

// @relation(UI-0014, scope=function)
test('back on a view left with the side panel open: the panel is opened again first, then the page is scrolled back', async () => {
  const s = await shell(texts(), { hash: '#/tasks', panel: true });
  const panelEl = { hidden: false, getAttribute: (k) => (k === 'data-panel-url' ? '/tasks/7' : null) };
  s.ids.view.querySelector = (q) => (q === '#detail-panel' ? panelEl : null);
  s.w.scrollY = 640;
  await s.click({ href: '#/tasks/7/edit' });
  s.ids.view.querySelector = () => null;
  await s.hash('#/tasks/7/edit');
  s.log.length = 0;
  await s.hash('#/tasks');
  assert.deepEqual(s.log, ['reopen /tasks/7', 'scroll 640']);
  s.log.length = 0;
  await s.hash('#/people');
  assert.deepEqual(s.log, ['scroll 0']);
});

// @relation(UI-0026, scope=function)
test('a view drawn again keeps the focus and what is typed in quick add', async () => {
  const s = await shell(texts());
  let box = { id: 'line', inView: true, name: 'line', type: 'text', tagName: 'INPUT', value: 'Call the bank' }, focused = 0;
  const make = () => ({ getAttribute: (k) => (k === 'data-form' ? 'quick' : null), elements: [box] });
  let form = make();
  s.ids.view.find = (q) => (q === 'form[data-keep]' ? [form] : []);
  s.w.document.activeElement = box;
  s.behaviour.render = () => { box = Object.assign({}, box, { value: '', focus: () => { focused++; } }); form = make(); s.ids.line = box; s.w.document.activeElement = null; return H.html`x`; };
  s.behaviour.action = (ctx) => ctx.render();
  await s.click({ 'data-action': 'act' });
  assert.equal(box.value, 'Call the bank');
  assert.equal(focused, 1);
  s.w.document.activeElement = box;
  await s.hash('#/tasks');
  assert.equal(box.value, '', 'another view starts empty');
});

// ---- refresh when the window gets the focus (STO-0035)

// @relation(STO-0035, scope=function)
test('focus: a change made outside is read and the view drawn again, said in the page; nothing changed, nothing drawn', async () => {
  const s = await shell(texts(), { hash: '#/tasks' });
  const drawn = s.pageCalls.length;
  await s.focus();
  assert.equal(s.pageCalls.length, drawn);
  outside(s, T1, /^title = .*$/m, 'title = "Changed"');
  await s.focus();
  assert.equal(s.pageCalls.length, drawn + 1);
  assert.equal(s.last().ctx.model.task.get('1').title, 'Changed');
  assert.equal(s.last().ctx.redraw, true);
  assert.match(s.messages()[0], /msg info[^>]*>The data folder changed outside the application; the page shows it now\./);
  s.w.TABS.shell.repo.clock = () => Date.now() + 864e5;
  await s.focus();
  assert.equal(s.pageCalls.length, drawn + 2, 'another day: the view is drawn again');
});

// @relation(STO-0035, scope=function)
test('focus: while a form is typed in, was refused, or a question is open, the folder is not read again', async () => {
  const s = await shell(texts(), { hash: '#/tasks/new' });
  await s.input(formEl('f', { title: 'typing' }));
  outside(s, T1, /^title = .*$/m, 'title = "Changed"');
  const drawn = s.pageCalls.length;
  await s.focus();
  assert.equal(s.pageCalls.length, drawn);
  assert.notEqual(s.w.TABS.shell.repo.model.task.get('1').title, 'Changed', 'not even read');
  assert.deepEqual(s.messages(), []);
  await s.hash('#/tasks');
  await s.focus();
  assert.equal(s.last().ctx.model.task.get('1').title, 'Changed', 'read once the form was left');
  const q = await shell(texts());
  outside(q, T1, /^title = .*$/m, 'title = "Changed"');
  q.w.dialogOpen = true;
  const n = q.pageCalls.length;
  await q.focus();
  assert.equal(q.pageCalls.length, n);
});

// @relation(STO-0037, scope=function)
test('focus: a folder that can\'t be read is said once, the page stays, and the message goes when it can', async () => {
  const s = await shell(texts()), list = s.storage.list;
  s.storage.list = () => Promise.reject(new Error('refused'));
  await s.focus(); await s.focus();
  assert.equal(s.messages().length, 1);
  assert.match(s.messages()[0], /could not be read again \(refused\)\. The page shows what it read before\./);
  s.storage.list = list;
  await s.focus();
  assert.deepEqual(s.messages(), []);
});

// ---- a new version of the application (UI-0028)

// @relation(UI-0028, scope=function)
test('a new version: the start view reloads at once; elsewhere the page offers it, and asks when something would be lost', async () => {
  const start = await shell({}, { demo: false });
  await start.updateReady();
  assert.equal(start.reloads.length, 1);
  const q = await shell({}, { demo: false });
  q.w.dialogOpen = true;
  await q.updateReady();
  assert.equal(q.reloads.length, 0);
  const s = await shell(texts());
  await s.updateReady();
  const notice = s.ids.update.innerHTML;
  assert.match(notice, /A new version of TABS is ready\.[\s\S]*<button type="button" data-action="reload-app">Reload<\/button><\/p>$/);
  await s.hash('#/tasks');
  assert.equal(s.ids.update.innerHTML, notice, 'it stays');
  await s.click({ 'data-action': 'reload-app' });
  assert.deepEqual(s.asked, ['Reloading starts the demonstration again from the example data: the changes made in it are lost. Reload anyway?']);
  s.w.TABS.shell.demo = false;
  await s.input(formEl('f', { title: 'typing' }));
  await s.click({ 'data-action': 'reload-app' });
  assert.equal(s.asked[1], 'The form has changes that are not saved: reloading the page loses them. Reload anyway?');
  assert.equal(s.reloads.length, 0, '"no": not reloaded');
  s.answers.push(true);
  await s.click({ 'data-action': 'reload-app' });
  assert.equal(s.reloads.length, 1);
  assert.equal((await s.unload()).defaultPrevented, false, 'asked once, not twice');
});

// ---- what the shell keeps, and for how long

// @relation(STO-0045, scope=function)
test('a form refused after the folder was read again is still compared with the text it was first drawn from', async () => {
  const s = await shell(texts());
  taskForm(s, '1');
  await s.hash('#/tasks/1/edit');
  outside(s, T1, /^priority = .*$/m, 'priority = "low"');
  await s.w.TABS.shell.repo.refresh();
  await s.submit(formEl('f', { title: ['Old', ''], notes: 'n' })); // refused, and drawn again
  await s.submit(formEl('f', { title: ['', 'Mine'], notes: 'n' }));
  assert.equal(s.conflicts.length, 1, 'the person never saw the new priority');
  assert.match(s.storage.files[T1].text, /priority = "low"/);
});

// @relation(UI-0032, scope=function)
test('a refused form left with the browser\'s Back starts anew; "Put back" does nothing once the page was left', async () => {
  const s = await shell(texts());
  taskForm(s, '2');
  await s.hash('#/tasks/2/edit');
  await s.submit(formEl('f', { title: ['x', ''], notes: 'n' }));
  assert.ok(s.last().ctx.form);
  await s.hash('#/people'); await s.hash('#/tasks/2/edit');
  assert.equal(s.last().ctx.form, null);
  outside(s, 'tasks/items/2.toml', 'priority = "urgent"', 'priority = "low"');
  s.choices.push('reload');
  await s.submit(formEl('f', { title: ['x', 'Mine'], notes: 'n' }));
  const n = /data-offer="(\d+)"/.exec(s.messages()[0])[1];
  await s.hash('#/people');
  await s.click({ 'data-action': 'offer', 'data-offer': n });
  assert.equal(s.w.TABS.shell.formState, null);
  assert.equal(s.last().name, 'people:list');
});

// @relation(UI-0021, scope=function)
test('the first wrong field of a refused form gets the focus', async () => {
  const s = await shell(texts(), { hash: '#/tasks/new' });
  let focused = 0;
  s.ids.view.find = (q) => (q.startsWith('.has-error') ? [{ focus: () => { focused++; } }] : []);
  s.behaviour.form = (ctx, values) => ctx.run(() => { throw C.formError({ title: ['No.'] }); }, { form: 'f', values, fields: ['title'] });
  await s.submit(formEl('f', { title: '' }));
  assert.equal(focused, 1);
});

test('another folder opened while the first is read again: nothing of the first is shown or said', async () => {
  const s = await shell(texts()), sh = s.w.TABS.shell, list = s.storage.list.bind(s.storage);
  let go;
  outside(s, T1, /^title = .*$/m, 'title = "Changed"');
  s.storage.list = async (...a) => { await new Promise((r) => { go = r; }); s.storage.list = list; return list(...a); };
  const focus = s.focus();
  await settle();
  const other = new (require('../app/js/repo.js').Repo)(new MemoryStorage({}, 'other'));
  await other.load();
  sh.repo = other;
  const drawn = s.pageCalls.length;
  go();
  await focus;
  assert.equal(s.pageCalls.length, drawn);
  assert.deepEqual(s.messages(), []);
});

// ---- alerts (what they are and when they show is tested in alerts.test.js)

// A folder with one task that reminds `s` seconds from now; the shell's clock is moved with `ahead`.
function reminding(s, more) {
  const at = new Date(Date.now() + s * 1000).toISOString().slice(0, 19) + 'Z';
  return Object.assign({ 'people.toml': texts()['people.toml'], 'settings.toml': 'schema = 1\norganisation = "O"\ntime_zone = "UTC"\n',
    'tasks/items/r1.toml': 'schema = 1\ntitle = "Call"\nreminders = [{ id = "1", at = ' + at + ' }]\n' }, more);
}
const ahead = async (s, sec) => { s.w.TABS.shell.repo.clock = () => Date.now() + sec * 1000; await s.focus(); };

// @relation(ALR-0009, scope=function)
test('alerts: the bell and the title say how many wait, from the moment one comes due; nothing once the folder is closed', async () => {
  const none = await shell({}, { demo: false });
  assert.equal(none.ids.bell.hidden, true, 'no folder open');
  const s = await shell(reminding(30), { hash: '#/tasks' });
  assert.deepEqual([s.ids.bell.hidden, s.ids['bell-count'].innerHTML, s.ids.bell.attrs['aria-label'], s.w.document.title], [false, '', 'Alerts', 'tasks:list · O']);
  await ahead(s, 60);
  assert.match(s.ids['bell-count'].innerHTML, />1</);
  assert.deepEqual([s.ids.bell.attrs['aria-label'], s.w.document.title], ['Alerts: 1 reminder waits', '(1) tasks:list · O']);
  assert.match(s.messages().join(''), /Reminder: Call.*data-action="offer"[^>]*>Open</);
  await s.hash('#/people');
  assert.equal(s.w.document.title, '(1) people:list · O', 'also in the next view');
  s.behaviour.action = async (ctx) => { if (await ctx.run((repo) => S.complete_task(repo, ctx.actor, 'r1'))) ctx.done('Done.'); };
  await s.click({ 'data-action': 'act' });
  assert.deepEqual([s.ids['bell-count'].innerHTML, s.w.document.title], ['', 'people:list · O'], 'done: it no longer waits');
});

// @relation(ALR-0008, scope=function)
test('alerts: Open goes to the task, asking first when a form has something typed', async () => {
  const open = async (typed, answer) => {
    const s = await shell(reminding(30), { hash: '#/people' });
    await ahead(s, 60);
    if (typed) await s.input(formEl('f', { title: ['a', 'b'] }));
    s.answers.push(answer);
    await s.click({ 'data-action': 'offer', 'data-offer': /data-offer="(\d+)"/.exec(s.messages().join(''))[1] });
    return [s.location.hash, s.asked.length];
  };
  assert.deepEqual(await open(false), ['#/tasks/r1', 0]);
  assert.deepEqual(await open(true, false), ['#/people', 1], 'stayed, with what was typed');
  assert.deepEqual(await open(true, true), ['#/tasks/r1', 1]);
});

// @relation(ALR-0007, scope=function)
test('alerts: the page of alerts is drawn again when what waits changes, unless something is being typed in it', async () => {
  const s = await shell(reminding(30), { hash: '#/alerts' });
  const drawn = () => s.pageCalls.length;
  let n = drawn(); await s.focus(); assert.equal(drawn(), n, 'nothing new, not drawn');
  await ahead(s, 60); assert.ok(drawn() > n);
  s.w.document.activeElement = Object.assign(new El('select'), { inView: true, closest: () => null });
  n = drawn(); await s.input(formEl('choices', { whose: ['mine', 'all'] })); await s.last().ctx.alerts.dismiss(['r1']);
  assert.equal(drawn(), n, 'typing');
  assert.equal(s.ids['bell-count'].innerHTML, '', 'the bell knows');
  await s.hash('#/tasks'); n = drawn(); await s.last().ctx.alerts.choose('all'); assert.equal(drawn(), n, 'another page');
});

// @relation(ALR-0003, scope=function)
test('alerts: those of the person chosen; another person has others', async () => {
  const files = reminding(30);
  files['tasks/items/r1.toml'] = files['tasks/items/r1.toml'].replace('reminders', 'assignee = "2"\nreminders');
  const s = await shell(files);
  await s.change({ 'data-who': '', value: '1' }, 'SELECT'); await ahead(s, 60);
  assert.equal(s.ids['bell-count'].innerHTML, '');
  await s.change({ 'data-who': '', value: '2' }, 'SELECT');
  assert.match(s.ids['bell-count'].innerHTML, />1</);
});

// @relation(ALR-0009, scope=function)
test('alerts: once the folder is closed nothing waits and nothing more is shown', async () => {
  const s = await shell(reminding(30), { demo: false, canPick: true, remembered: { key: 'k', name: 'd', handle: { name: 'd' } } });
  s.TABS.folders.permission = () => Promise.resolve('granted'); s.TABS.folders.reopen = () => Promise.resolve();
  s.TABS.storage.FolderStorage = function () { return s.storage; };
  await s.click({ 'data-action': 'reopen-folder' });
  const a = () => s.last().ctx.alerts;
  await ahead(s, 60); assert.equal(a().view().waiting.length, 1);
  await s.click({ 'data-action': 'close-folder' });
  assert.deepEqual([a().view().waiting, s.w.TABS.shell.waiting, s.ids.bell.hidden, s.w.document.title], [[], 0, true, 'TABS']);
  const said = s.messages().length; await a().look(); assert.equal(s.messages().length, said);
});

// ---- the shared folder: the refresh each minute

// @relation(SYN-0001, scope=function)
test('each minute, while the page is seen, what changed outside is shown; not while hidden', async () => {
  const s = await shell(texts());
  assert.deepEqual(s.intervals.map(([, ms]) => ms), [60000]);
  const title = () => s.w.TABS.shell.repo.model.task.get('1').title;
  outside(s, T1, /title = "[^"]*"/, 'title = "Changed outside"');
  s.w.document.visibilityState = 'hidden'; await s.minute(); assert.notEqual(title(), 'Changed outside');
  s.w.document.visibilityState = 'visible'; const n = s.pageCalls.length; await s.minute();
  assert.equal(title(), 'Changed outside');
  assert.equal(s.pageCalls.length, n + 1);
  assert.match(s.messages().join(''), /changed outside the application/);
  await s.minute(); assert.equal(s.pageCalls.length, n + 1, 'nothing new, not drawn');
});

// @relation(SYN-0001, scope=function)
test('the minute waits for a drag, a choice, a box being typed in, a question and a form not saved', async () => {
  const s = await shell(texts());
  const el = (tagName, type, keep) => ({ tagName, type, inView: true, closest: (q) => (keep && q === 'form[data-keep]' ? {} : null), focus() {} });
  const tried = async (set, unset, want) => {
    let reads = 0; const list = s.storage.list;
    s.storage.list = (...a) => { reads++; return list.apply(s.storage, a); };
    set(); await s.minute(); unset();
    s.storage.list = list;
    assert.equal(reads > 0, want);
  };
  const active = (e) => [() => { s.w.document.activeElement = e; }, () => { s.w.document.activeElement = null; }];
  for (const e of [el('SELECT', 'select-one'), el('INPUT', 'search'), el('INPUT', 'text'), el('TEXTAREA', 'textarea')]) await tried(...active(e), false);
  for (const e of [el('INPUT', 'checkbox'), el('BUTTON', 'submit'), el('A'), el('INPUT', 'text', true)]) await tried(...active(e), true);
  await tried(() => { s.ids.view.find = (q) => (q === '.dragging' ? [{}] : []); }, () => { s.ids.view.find = null; }, false);
  await tried(() => { s.w.dialogOpen = true; }, () => { s.w.dialogOpen = false; }, false);
  await s.input(formEl('f', { title: ['a', 'b'] }));
  await tried(() => {}, () => {}, false);
});

// @relation(SYN-0001, scope=function)
test('a drag that began while the folder was read: the view is drawn at a later look, once', async () => {
  const s = await shell(texts()), list = s.storage.list, dragging = () => { s.ids.view.find = (q) => (q === '.dragging' ? [{}] : []); };
  outside(s, T1, /title = "[^"]*"/, 'title = "Later"');
  s.storage.list = (...a) => { dragging(); return list.apply(s.storage, a); };
  const n = s.pageCalls.length; await s.focus();
  assert.equal(s.pageCalls.length, n, 'not drawn under the drag');
  s.storage.list = list; s.ids.view.find = null;
  await s.minute(); assert.equal(s.pageCalls.length, n + 1);
  await s.minute(); assert.equal(s.pageCalls.length, n + 1);
});

// @relation(SYN-0001, scope=function)
test('an action started while the folder is being read waits for it, and is given what was read', async () => {
  const s = await shell(texts()), list = s.storage.list;
  let go; const held = new Promise((r) => { go = r; });
  outside(s, T1, /title = "[^"]*"/, 'title = "New"');
  s.storage.list = async (...a) => { await held; return list.apply(s.storage, a); };
  let seen = null;
  s.behaviour.action = async (ctx) => { await ctx.run((repo) => { seen = repo.model.task.get('1').title; return S.complete_task(repo, ctx.actor, '2'); }); };
  const reading = s.focus(), acting = s.click({ 'data-action': 'act' });
  s.storage.list = list; go(); await Promise.all([reading, acting]);
  assert.equal(seen, 'New');
  assert.doesNotMatch(s.messages().join(''), /Try again/);
});

// @relation(SYN-0001, scope=function)
test('one reading at a time, and a failure that lasts is the same message, not one more each minute', async () => {
  const s = await shell(texts()), list = s.storage.list;
  let reads = 0, go; const held = new Promise((r) => { go = r; });
  s.storage.list = async (path) => { if (path === '') reads++; await held; return list.call(s.storage, path); };
  const both = [s.focus(), s.minute()];
  go(); await Promise.all(both);
  assert.equal(reads, 1);
  s.storage.list = () => Promise.reject(new Error('refused'));
  await s.minute(); const first = s.ids.messages.kids[0];
  await s.minute(); assert.equal(s.ids.messages.kids.length, 1); assert.equal(s.ids.messages.kids[0], first, 'not said again');
  s.storage.list = () => Promise.reject(new Error('busy'));
  await s.minute(); assert.match(s.messages().join(''), /busy/); assert.equal(s.ids.messages.kids.length, 1);
});

// ---- the findings of the M8 audit

const tickOf = (s, id) => { s.behaviour.action = async (ctx) => { s.result = await ctx.run((repo) => S.complete_task(repo, ctx.actor, id, ctx.shown('task', id))); if (s.result) ctx.done(); }; };

// @relation(STO-0047, scope=function)
test('a row older than the folder: the view was not drawn while a box had the keyboard; the tick is refused and the view drawn', async () => {
  const s = await shell(texts(), { hash: '#/tasks' });
  tickOf(s, '1');
  s.w.document.activeElement = Object.assign(new El('input'), { type: 'text', inView: true, closest: () => null });
  outside(s, T1, /title = "[^"]*"/, 'title = "New"');
  let n = s.pageCalls.length;
  await s.focus();
  assert.equal(s.pageCalls.length, n, 'not drawn: the keyboard is in a box');
  assert.equal(s.w.TABS.shell.repo.model.task.get('1').title, 'New');
  const text = s.storage.files[T1].text;
  await s.change({ 'data-action': 'act' }, 'INPUT');
  assert.equal(s.result, false);
  assert.equal(s.storage.files[T1].text, text, 'nothing written');
  assert.match(s.messages().join(''), /&#39;New&#39; was changed since this page showed it, so nothing was done/);
  assert.equal(s.pageCalls.length, n + 1, 'drawn as it is now');
  await s.change({ 'data-action': 'act' }, 'INPUT');
  assert.equal(s.result.task.id, '1', 'done again on what is shown');
});

// @relation(STO-0047, scope=function)
test('a row pressed while the folder is being read is compared with what the page showed when it was pressed', async () => {
  const s = await shell(texts(), { hash: '#/tasks' }), list = s.storage.list;
  tickOf(s, '1');
  let go; const held = new Promise((r) => { go = r; });
  outside(s, T1, /title = "[^"]*"/, 'title = "New"');
  s.storage.list = async (...a) => { await held; return list.apply(s.storage, a); };
  const reading = s.focus(), acting = s.change({ 'data-action': 'act' }, 'INPUT');
  s.storage.list = list; go(); await Promise.all([reading, acting]);
  assert.equal(s.result, false);
  assert.match(s.messages().join(''), /was changed since this page showed it/);
});

// @relation(UI-0022, scope=function)
test('a question answered after the page changed does nothing, for a button and for a form; an open one is closed', async () => {
  for (const send of [(s) => s.click({ 'data-action': 'act', 'data-confirm': 'Delete?' }), (s) => s.submit(formEl('f', {}, { 'data-confirm': 'Delete?' }))]) {
    for (const closes of [true, false]) {
      const s = await shell(texts(), { hash: '#/tasks/2' });
      let acted = 0;
      s.behaviour.action = s.behaviour.form = () => { acted++; };
      s.hold.on = true; s.hold.closes = closes;
      const asked = send(s);
      await settle();
      const n = s.closed.length;
      await s.hash('#/tasks/1');
      assert.equal(s.closed.length, n + 1);
      if (!closes) s.hold.end(true);
      await asked;
      assert.equal(acted, 0);
      if (!closes) assert.match(s.messages().join(''), /The page changed while the question was open, so nothing was done/);
      s.hold.on = false; s.answers.push(true); await send(s);
      assert.equal(acted, 1);
    }
  }
});

// @relation(STO-0006, scope=function)
test('a conflict answered after the page changed: nothing is written and no error of the program is shown', async () => {
  const s = await shell(texts(), { hash: '#/tasks/1/edit' });
  taskForm(s, '1'); await s.hash('#/tasks/1/edit');
  outside(s, T1, /title = "[^"]*"/, 'title = "New"');
  s.hold.on = true; s.hold.closes = false;
  const sent = s.submit(formEl('f', { title: ['a', 'Mine'] }));
  await settle();
  assert.equal(s.conflicts.length, 1);
  s.behaviour.render = null;
  await s.hash('#/tasks/2');
  s.hold.end('overwrite');
  await sent;
  assert.match(s.storage.files[T1].text, /title = "New"/);
  assert.deepEqual(s.messages(), []);
});

// Three forms on a page, as Settings: `now` are its elements, new ones each time it is drawn.
function manyForms(s, stored) {
  const page = { now: {} };
  s.behaviour.render = (ctx) => {
    for (const name of ['f', 'g']) { const v = ctx.fill(name, { a: stored[name] }).a; page.now[name] = formEl(name, { a: v }); }
    return H.html`<p>forms</p>`;
  };
  s.ids.view.find = (q) => (q.startsWith('form[data-form]') ? Object.values(page.now) : []);
  s.TABS.pages.constructor.forms.g = (ctx, v) => s.behaviour.form(ctx, v);
  page.type = async (name, v) => { page.now[name].elements[0].value = v; await s.input(page.now[name]); };
  page.value = (name) => page.now[name].elements[0].value;
  return page;
}

// @relation(UI-0032, scope=function)
test('several forms on a page: saving or refusing one keeps what is typed in the others, which is still not saved', async () => {
  const stored = { f: 'one', g: 'two' }, s = await shell(texts(), { hash: '#/settings' }), page = manyForms(s, stored);
  s.w.TABS.shell.drawn = null; await s.hash('#/settings');
  await page.type('f', 'typed'); await page.type('g', 'new');
  s.behaviour.form = async (ctx, v) => { if (await ctx.run(() => { throw C.formError({ a: ['No.'] }); }, { form: 'g', values: v, fields: ['a'] })) ctx.done('Saved.'); };
  await s.submit(page.now.g);
  assert.deepEqual([page.value('f'), page.value('g'), s.w.TABS.shell.dirty], ['typed', 'new', true]);
  // the other refused after it: the first refused keeps what was typed too
  s.behaviour.form = async (ctx, v) => { await ctx.run(() => { throw C.formError({ a: ['No.'] }); }, { form: 'f', values: v, fields: ['a'] }); };
  await s.submit(page.now.f);
  assert.deepEqual([page.value('f'), page.value('g'), s.w.TABS.shell.dirty], ['typed', 'new', true]);
  s.behaviour.form = async (ctx, v) => { if (await ctx.run(() => { stored.g = v.a; })) ctx.done('Saved.'); };
  await s.submit(page.now.g);
  assert.deepEqual([page.value('f'), page.value('g'), s.w.TABS.shell.dirty], ['typed', 'new', true]);
  s.behaviour.form = async (ctx, v) => { if (await ctx.run(() => { stored.f = v.a; })) ctx.done('Saved.'); };
  await s.submit(page.now.f);
  assert.deepEqual([page.value('f'), page.value('g'), s.w.TABS.shell.dirty], ['typed', 'new', false]);
});

// @relation(UI-0033, scope=function)
test('Undo beside a form being typed in leaves the form as it is; pressed while another action runs it waits', async () => {
  const s = await shell(texts());
  s.behaviour.action = async (ctx) => {
    const r = await ctx.run((repo) => S.complete_task(repo, ctx.actor, '1'));
    if (r) ctx.done('Completed.', null, 'success', { label: 'Undo', run: async (c) => { if (await c.run((repo) => S.undo_complete(repo, c.actor, r.undo))) c.done('Undone.'); } });
  };
  const undo = () => /data-offer="(\d+)"/.exec(s.messages().join(''))[1], status = () => s.w.TABS.shell.repo.model.task.get('1').status;
  await s.click({ 'data-action': 'act' });
  let n = undo();
  await s.hash('#/tasks/2/edit');
  await s.input(formEl('f', { title: 'typing' }));
  const drawn = s.pageCalls.length;
  await s.click({ 'data-action': 'offer', 'data-offer': n });
  assert.deepEqual([status(), s.pageCalls.length, s.w.TABS.shell.dirty], ['doing', drawn, true]);
  s.w.TABS.shell.dirty = false;
  await s.click({ 'data-action': 'act' });
  n = undo();
  let end; s.behaviour.action = (ctx) => ctx.run(() => new Promise((r) => { end = r; }));
  const slow = s.click({ 'data-action': 'act' }); await settle();
  const pressed = s.click({ 'data-action': 'offer', 'data-offer': n }); await settle();
  assert.equal(status(), 'done');
  end(); await Promise.all([slow, pressed]);
  assert.equal(status(), 'doing');
});

// @relation(UI-0032, scope=function)
test('"Lose them" answered and the folder chooser then closed: the form is still guarded', async () => {
  const s = await shell(texts(), { hash: '#/tasks/1/edit' });
  await s.input(formEl('f', { title: 'typing' }));
  s.answers.push(true);
  await s.click({ 'data-action': 'choose-folder' });
  assert.equal(s.w.TABS.shell.dirty, true);
  assert.equal((await s.unload()).defaultPrevented, true);
});

// @relation(UI-0020, scope=function)
test('a folder closed: nobody of it is left in "Who am I?"', async () => {
  const s = await shell(texts());
  assert.match(s.ids.who.innerHTML, /<option/);
  s.w.TABS.shell.demo = false;
  await s.click({ 'data-action': 'close-folder' });
  assert.equal(s.w.TABS.shell.repo, null);
  assert.equal(s.ids.who.innerHTML, '');
});

// @relation(SYN-0001, scope=function)
test('a list of choices left with the keyboard after the choice does not hold back the reading; one being used does', async () => {
  const s = await shell(texts());
  const box = Object.assign(new El('select'), { closest: () => null });
  s.w.document.activeElement = box;
  const title = () => s.w.TABS.shell.repo.model.task.get('1').title;
  outside(s, T1, /title = "[^"]*"/, 'title = "A"');
  await s.minute(); assert.notEqual(title(), 'A', 'open under the hand');
  await s.change({ 'data-who': '', value: '2' }, 'SELECT');
  await s.minute(); assert.equal(title(), 'A');
  outside(s, T1, /title = "[^"]*"/, 'title = "B"');
  await s.key(); await s.minute(); assert.equal(title(), 'A', 'touched again');
});

// @relation(SEC-0007, scope=function)
test('inside the frame of another page nothing is opened, not even the demonstration', async () => {
  const s = await shell(texts(), { top: {} });
  assert.equal(s.w.TABS.shell.repo, null);
  assert.match(s.ids.view.innerHTML, /does not run inside another page/);
  assert.match(s.ids.view.innerHTML, /<a href="\.\/" target="_blank" rel="noopener">/);
  assert.equal(s.ids['main-nav'].hidden, true);
  assert.ok((await shell(texts(), { top: 'self' })).w.TABS.shell.repo);
});
