// The shell (app/js/main.js) run under Node over a small stand-in of the document: for the tests of the shell
// (main-shell.test.js, shell-folders.test.js).
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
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
  for (const id of ['view', 'messages', 'banner', 'update', 'version', 'main-nav', 'tenant', 'who', 'problems-link', 'nav-today', 'bell', 'bell-count', 'folder-states', 'journal-states']) ids[id] = new El('div', id);
  const told = [], append = ids.messages.appendChild; // every message, also those taken away since
  ids.messages.appendChild = function (n) { told.push(n.outerHTML); return append.call(this, n); };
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
  const waited = [], conflicts = [], choices = [], asked = [], askedOptions = [], buttons = [], answers = [], scrolls = [], log = [], reopened = [], reloads = [];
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
    dialog: { close: () => { closed.push(1); if (hold.end && hold.closes) hold.end(null); }, confirm: (text, o) => { asked.push(text); askedOptions.push(o || null); if (hold.on) return new Promise((r) => { hold.end = (v) => { hold.end = null; r(v === true); }; }); return Promise.resolve(answers.length ? answers.shift() : false); }, ask: (text, b) => { asked.push(text); buttons.push(b); return Promise.resolve(answers.length ? answers.shift() : null); }, conflict: (text, overwrite) => { conflicts.push([text, overwrite]); waited.push(body.classList.contains('working')); if (hold.on) return new Promise((r) => { hold.end = (v) => { hold.end = null; r(v); }; }); return Promise.resolve(choices.length ? choices.shift() : null); } },
    detailPanel: { wire: () => (opts.panel ? panel : null), layout: () => '', bar: () => H.html`` },
    // the real rules of ui/folders.js, over what the browser would keep
    folders: Object.assign({}, require('../app/js/ui/folders.js'), { load: () => Promise.resolve(opts.remembered ? [opts.remembered] : []), pick: () => { picks.push(1); return opts.picked ? Promise.resolve(opts.picked) : Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })); }, permission: () => Promise.resolve('prompt') }, opts.folders),
    storage: { canPick: opts.canPick !== false, demoStorage: (d, name) => { if (name) return new MemoryStorage(d.files, name); Object.assign(opened, d.files); return storage; }, MemoryStorage, FolderStorage: function (h) { return h.storage; } },
    workspace: opts.limit ? Object.assign({}, require('../app/js/workspace.js'), { Workspace: class extends require('../app/js/workspace.js').Workspace { constructor(s, o) { super(s, Object.assign({ limit: opts.limit }, o)); } } }) : require('../app/js/workspace.js'),
    exampleData: { files, restricted: { files: opts.restricted || {} } }, alerts: require('../app/js/alerts.js'),
    pages: { placeholder: generic, notfound: generic, constructor: generic }
  };
  let hashNow = opts.hash || '';
  const location = { get hash() { return hashNow; }, set hash(h) { hashNow = h; if (w.auto) fire(winListeners)('hashchange'); }, search: opts.search !== undefined ? opts.search : opts.demo === false ? '' : '?demo', pathname: '/index.html', href: '', reload: () => reloads.push(1) };
  const w = {
    TABS, ReturnToCore: require('../app/js/return-to-core.js'), document, location, history: { scrollRestoration: 'auto' },
    sessionStorage: store(session), localStorage: store(local), setInterval: (fn, ms) => { intervals.push([fn, ms]); }, scrollY: 0, innerWidth: 1400,
    scrollTo: (x, y) => { scrolls.push(y); log.push('scroll ' + y); }, addEventListener: on(winListeners),
    CustomEvent, URLSearchParams, console, setTimeout: (fn, ms) => setTimeout(fn, opts.hurry && ms === 3000 ? opts.hurry : ms).unref(), clearTimeout, Promise, dialogOpen: false, auto: false
  };
  // `opts.notices`: notifications allowed, those on the screen kept in that array
  if (opts.notices) {
    const reg = { getNotifications: async () => opts.notices.slice(), showNotification: async (title, o) => {
      const it = { title, tag: o.tag, data: o.data, close: () => { opts.notices.splice(opts.notices.indexOf(it), 1); } };
      opts.notices.push(it);
    } };
    w.Notification = { permission: 'granted' };
    location.protocol = 'https:';
    w.navigator = { serviceWorker: { ready: Promise.resolve(reg), addEventListener() {} } };
  }
  w.window = w;
  if (opts.top) w.top = opts.top === 'self' ? w : opts.top;
  vm.runInNewContext(MAIN, w);
  await settle();
  const messages = () => ids.messages.kids.map((k) => k.outerHTML);
  return {
    w, ids, TABS, hold, closed, key: () => fire(docListeners)('keydown'), body, root, storage, asked, askedOptions, buttons, answers, scrolls, log, reopened, reloads, pageCalls, behaviour, messages, told,
    updateReady: () => fire(docListeners)('tabs-update'),
    click: (attrs) => fire(docListeners)('click', { target: target(attrs), button: 0 }),
    submit: (form) => fire(docListeners)('submit', { target: form }),
    input: (form) => fire(docListeners)('input', { target: form }),
    hash: (h) => { location.hash = h; return fire(winListeners)('hashchange'); },
    unload: () => fire(winListeners)('beforeunload'), change: (attrs, tag) => fire(docListeners)('change', { target: target(attrs, tag) }), conflicts, waited, choices, opened, location, session, local,
    focus: () => fire(winListeners)('focus'),
    hide: () => { document.visibilityState = 'hidden'; return fire(docListeners)('visibilitychange'); },
    see: () => { document.visibilityState = 'visible'; return fire(docListeners)('visibilitychange'); },
    minute: async () => { intervals.forEach(([fn]) => fn()); await settle(); }, intervals,
    last: () => pageCalls[pageCalls.length - 1], picks
  };
}

module.exports = { shell, El, target, formEl, tick, settle };
