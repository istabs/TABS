/*
 * The shell of the application (DOM): opening a data folder, the menubar, the routes and the handling of clicks by
 * delegation (no inline handler: SEC-0003). M1: a folder, or the demonstration, is read into the model; Today says how
 * much it holds and Problems lists what is wrong in it. The other routes are placeholders; the pages come in M4.
 */
// @relation(STO-0001, scope=file)
// @relation(STO-0003, scope=file)
// @relation(STO-0004, scope=file)
// @relation(STO-0005, scope=file)
// @relation(STO-0014, scope=file)
// @relation(UI-0017, scope=file)
// @relation(SEC-0003, scope=file)
(function () {
  'use strict';
  var TABS = window.TABS, H = TABS.html, html = H.html, R = TABS.router, FOLDERS = TABS.folders;
  var $ = function (id) { return document.getElementById(id); };
  var view = $('view'), banner = $('banner');
  $('version').textContent = 'v' + TABS.version; // @relation(UI-0030, scope=line)

  var shell = { repo: null, storage: null, demo: false, remembered: null };
  TABS.shell = shell; // for the console and the tests in a browser

  function paintBar() {
    var open = !!shell.storage, tenant = $('tenant');
    $('main-nav').hidden = tenant.hidden = !open;
    if (open) { tenant.textContent = shell.storage.name; tenant.title = 'Data folder: ' + shell.storage.name; }
    var problems = open ? shell.repo.model.problems.length : 0, link = $('problems-link');
    link.hidden = !problems;
    link.textContent = problems === 1 ? '1 problem' : problems + ' problems';
  }

  // @relation(STO-0004, scope=function)
  // @relation(STO-0005, scope=function)
  function paintBanner() {
    if (shell.demo) {
      H.put(banner, html`<p class="banner demo" role="note"><strong>Demonstration.</strong> The example data, in memory: nothing is
saved anywhere, and reloading the page starts again from the example. <a href="${location.pathname}">Leave the demonstration</a></p>`);
    } else if (shell.storage && shell.storage.readOnly) {
      H.put(banner, html`<p class="banner read-only" role="note"><strong>Read only.</strong> This browser can't write a folder, so
"${shell.storage.name}" is open for reading only and no control changes a record. The pages show the folder as it was when it
was chosen: a change made to it since shows once it is chosen again, and reloading the page asks for it again. To edit, open it in
Chrome or Edge.</p>`);
    } else banner.textContent = '';
  }

  function count(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  var SHOWN = 500; // problems on one page: a folder of thousands of broken files must still open
  // @relation(STO-0014, scope=function)
  function problemsPage(m) {
    if (!m.problems.length) return html`<h1>Problems</h1><p class="muted">Every file of the folder was read without a problem.</p>`;
    var errors = m.problems.filter(function (p) { return p.level === 'error'; });
    var list = errors.concat(m.problems.filter(function (p) { return p.level !== 'error'; }));
    return html`<h1>Problems</h1>
<p class="muted">A file with an error is not written by the application until it is corrected; a warning is kept as it is.</p>
<ul>${list.slice(0, SHOWN).map(function (p) { return html`<li><strong>${p.level === 'error' ? 'Error' : 'Warning'}</strong> ${p.file}: ${p.where} ${p.message}</li>`; })}</ul>
${list.length > SHOWN ? html`<p>and ${count(list.length - SHOWN, 'more', 'more')}, shown when these are corrected.</p>` : ''}`;
  }

  function summary(m) {
    return html`<h1>Today</h1>
<p>${shell.demo ? 'The example' : 'This folder'} holds ${count(m.tasks.length, 'task', 'tasks')}, ${count(m.lists.length, 'list', 'lists')} and ${count(m.people.length, 'person', 'people')}.</p>
<p class="muted">The pages that show and change them arrive in a later version (milestone M4).</p>`;
  }

  function render() {
    if (!shell.storage) return;
    var route = R.parse(location.hash), known = R.routeOf(route.name);
    document.title = 'TABS · ' + shell.storage.name;
    var m = shell.repo.model;
    H.put(view, route.name === 'today' ? summary(m) : route.name === 'problems' ? problemsPage(m) : known
      ? html`<h1>${route.name}</h1><p class="muted">This page arrives in a later version (milestone ${known.milestone}).</p>`
      : html`<h1>Not found</h1><p><a href="#/">Today</a></p>`);
  }

  // @relation(STO-0003, scope=function)
  function showStart(error) {
    shell.storage = shell.repo = null;
    shell.demo = false;
    paintBar(); paintBanner();
    document.title = 'TABS';
    var r = shell.remembered;
    H.put(view, html`<div class="start">
<h1>TABS</h1>
<p>Tasks, kept as text files in a folder of your computer: no server and no database. Choose the data folder to work
with. <span class="muted">Version ${TABS.version}.</span></p>
${error ? html`<p class="msg error">${error}</p>` : ''}
${r ? html`<p><button type="button" class="default" data-action="reopen-folder">Reopen folder “${r.name}”</button></p>` : ''}
${TABS.storage.canPick
    ? html`<p><button type="button" data-action="choose-folder">${r ? 'Choose another folder…' : 'Choose a folder…'}</button>
<span class="muted">The folder is read and written; the browser asks to allow it.</span></p>`
    : html`<p class="banner read-only">This browser can't write a folder (only Chrome and Edge can), so a folder opens for reading only and no control changes a record.</p>
<p><label class="button">Open a folder (read only)…<input type="file" webkitdirectory multiple hidden data-change="open-files"></label></p>`}
<p><a href="?demo">Try it with the example data</a> <span class="muted">(a demonstration in memory: nothing is saved)</span></p>
</div>`);
  }

  // The folder is shown only once it was read: a load that fails goes back to the start view with the reason.
  // @relation(STO-0001, scope=function)
  async function open(storage, opts) {
    var repo = new TABS.repo.Repo(storage);
    try { await repo.load(); } catch (e) {
      showStart(e && e.code === 'gone' ? e.message : 'The folder “' + storage.name + '” could not be read: ' + (e && e.message ? e.message : String(e)));
      return;
    }
    shell.repo = repo;
    shell.storage = storage;
    shell.demo = !!(opts && opts.demo);
    paintBar(); paintBanner(); render();
  }

  async function chooseFolder() {
    try {
      var picked = await FOLDERS.pick();
      shell.remembered = { key: picked.key, name: picked.handle.name, handle: picked.handle };
      await open(new TABS.storage.FolderStorage(picked.handle));
    } catch (e) {
      if (e && e.name === 'AbortError') return; // the chooser was closed
      showStart('Could not use the folder: ' + (e && e.message ? e.message : String(e)));
    }
  }

  async function reopenFolder() {
    var r = shell.remembered;
    if (!r) return;
    try {
      await FOLDERS.reopen(r);
      await open(new TABS.storage.FolderStorage(r.handle));
    } catch (e) {
      showStart(e && e.message ? e.message : String(e));
    }
  }

  var ACTIONS = { 'choose-folder': chooseFolder, 'reopen-folder': reopenFolder };

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-action]');
    if (!el || !Object.prototype.hasOwnProperty.call(ACTIONS, el.getAttribute('data-action'))) return;
    ev.preventDefault();
    ACTIONS[el.getAttribute('data-action')]();
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.matches('input[data-change="open-files"]') && t.files && t.files.length) open(new TABS.storage.FileListStorage(t.files));
  });
  window.addEventListener('hashchange', render);

  // @relation(UI-0017, scope=function)
  (function () {
    var bar = document.querySelector('header.top');
    function publish() { document.documentElement.style.setProperty('--top-h', bar.getBoundingClientRect().height + 'px'); }
    publish();
    if (window.ResizeObserver) new ResizeObserver(publish).observe(bar); else window.addEventListener('resize', publish);
  })();

  (async function start() {
    if (new URLSearchParams(location.search).has('demo')) { await open(TABS.storage.demoStorage(TABS.exampleData), { demo: true }); return; }
    var list = await FOLDERS.load();
    shell.remembered = list[0] || null;
    if (shell.remembered && TABS.storage.canPick && (await FOLDERS.permission(shell.remembered)) === 'granted') {
      await open(new TABS.storage.FolderStorage(shell.remembered.handle));
      return;
    }
    if (!TABS.storage.canPick) shell.remembered = null;
    showStart();
  })();
})();
