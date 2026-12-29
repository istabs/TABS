/*
 * The shell of the application (DOM): opening a data folder, the menubar, the routes, the messages, refreshing on
 * focus, and the handling of every click and form of the pages by delegation (no inline handler: SEC-0003).
 * The decisions are in pure modules tested under Node (ui/router, ui/who, ui/errors, ui/forms, ui/html, ui/folders,
 * return-to-core); this file wires them to the page. How a page plugs in: Architecture.md, "How a page is built".
 * From ContractMgr2's main.js.
 */
// @relation(STO-0001, scope=file)
// @relation(STO-0002, scope=file)
// @relation(STO-0003, scope=file)
// @relation(STO-0004, scope=file)
// @relation(STO-0005, scope=file)
// @relation(STO-0006, scope=file)
// @relation(STO-0007, scope=file)
// @relation(STO-0014, scope=file)
// @relation(STO-0033, scope=file)
// @relation(STO-0034, scope=file)
// @relation(STO-0035, scope=file)
// @relation(STO-0037, scope=file)
// @relation(STO-0045, scope=file)
// @relation(STO-0047, scope=file)
// @relation(STO-0053, scope=file)
// @relation(STO-0054, scope=file)
// @relation(STO-0055, scope=file)
// @relation(UI-0003, scope=file)
// @relation(UI-0014, scope=file)
// @relation(UI-0017, scope=file)
// @relation(UI-0019, scope=file)
// @relation(UI-0020, scope=file)
// @relation(UI-0021, scope=file)
// @relation(UI-0022, scope=file)
// @relation(UI-0032, scope=file)
// @relation(UI-0037, scope=file)
// @relation(UI-0038, scope=file)
// @relation(ALR-0009, scope=file)
// @relation(SEC-0003, scope=file)
// @relation(SEC-0004, scope=file)
(function () {
  'use strict';
  var TABS = window.TABS, H = TABS.html, html = H.html, R = TABS.router, W = TABS.who, E = TABS.errors, F = TABS.forms, S = TABS.taskStatus;
  var DLG = TABS.dialog, DP = TABS.detailPanel, FOLDERS = TABS.folders, RT = window.ReturnToCore;
  var $ = function (id) { return document.getElementById(id); };
  var own = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); };
  var view = $('view'), messages = $('messages'), banner = $('banner');
  $('version').textContent = 'v' + TABS.version; // from the start, also before a folder is open (UI-0030)

  // `visit` counts the views reached by navigation: an action that ends after the person left its view knows it.
  var shell = {
    repo: null, storage: null, folder: null, demo: false, readOnly: false, who: null, route: null, page: null, visit: 0, day: null,
    reading: null, drawn: null, formState: null, refused: null, submitted: null, busy: false, idle: null, dirty: false, chosen: false, panel: null, remembered: null, title: 'TABS', waiting: 0, alertsShown: '', foldersShown: '', unnotedShown: '[]', stale: false, apart: false, following: null
  };
  TABS.shell = shell; // for the console and the tests in a browser

  /* ---------------- messages (UI-0003): confirmations become toasts (toast.js), errors stay ---------------- */

  var refreshError = null, refreshFailed = ''; // the message of a reading that failed, removed once one succeeds
  function clearMessages() { messages.textContent = ''; refreshError = null; }

  // What a message offers to do (Undo, Put back what I typed): number -> function(ctx). A toast outlives the next
  // action, so the last ones are kept.
  var offers = new Map(), lastOffer = 0;
  function offer(run) {
    offers.set(String(++lastOffer), run);
    if (offers.size > 20) offers.delete(offers.keys().next().value);
    return lastOffer;
  }

  // `tag`: success or info (a toast), error or warning (stays in the page until the next action); `links`: [{href,
  // label}]; `choose`: a button to choose the data folder again (it is gone, STO-0037); `button`: {label, run(ctx)},
  // something to do about it. Returns the message's element.
  // @relation(UI-0003, scope=function)
  // @relation(UI-0033, scope=function)
  function say(text, tag, links, choose, button) {
    var el = document.createElement('div');
    H.put(el, html`<p class="msg ${tag || 'success'}" role="status">${text}${links && links.length ? html` Change it in: ${H.join(links.slice(0, 20).map(function (l) {
      return html`<a href="${l.href}">${l.label}</a>`;
    }), ', ')}${links.length > 20 ? ' and ' + (links.length - 20) + ' more' : ''}` : ''}${choose && TABS.storage.canPick ? html` <button type="button" data-action="choose-folder">Choose the folder again…</button>` : ''}${button
      ? html` <button type="button" data-action="offer" data-offer="${offer(button.run)}">${button.label}</button>` : ''}</p>`);
    var node = el.firstChild;
    messages.appendChild(node);
    // toast.js turns the confirmations it finds after this event into toasts (the event is the original's)
    messages.dispatchEvent(new CustomEvent('htmx:afterSwap', { bubbles: true }));
    return node;
  }

  /* ---------------- the menubar ---------------- */

  function now() { return shell.repo.instant(); }
  function today() { return S.today(shell.repo.model, now()); }

  // The tasks to do now beside Today: they change with the clock too, so they are drawn apart from the rest of the bar
  // (drawing "Who am I?" again would close it under the person's hand).
  // @relation(UI-0031, scope=function)
  function paintCounts() {
    if (!shell.repo) return;
    var m = shell.repo.model, n = S.counts(m, W.chosen(m, shell.who), now()), all = n.overdue + n.today;
    H.put($('nav-today'), html`Today${all ? html` <span class="badge${n.overdue ? ' overdue' : ''}" title="${n.overdue} overdue, ${n.today} due today">${all}</span>` : ''}`);
  }

  /* ---------------- alerts (alerts.js): the bell, the title, the page of alerts ---------------- */

  // Go where an alert leads, asking first when something typed would be lost; on the start view, once a folder is open.
  // @relation(ALR-0008, scope=function)
  async function openAlert(hash) {
    if (!shell.repo) { location.hash = hash; return; }
    if (!(await mayLose('opening the reminder'))) return;
    go(hash);
  }

  function paintTitle() { document.title = (shell.waiting ? '(' + shell.waiting + ') ' : '') + shell.title; }

  // `n` alerts wait. The page of alerts is drawn again when what it shows is no longer so, unless the person is busy in it.
  // @relation(ALR-0009, scope=function)
  function alertsChanged(n) {
    var bell = $('bell'), text = n === 0 ? 'Alerts' : 'Alerts: ' + n + (n === 1 ? ' reminder waits' : ' reminders wait'), v = JSON.stringify(ALERTS.view());
    shell.waiting = n;
    paintTitle();
    bell.title = text;
    bell.setAttribute('aria-label', text);
    H.put($('bell-count'), n ? html`<span class="badge overdue">${n}</span>` : html``);
    if (v === shell.alertsShown) return;
    shell.alertsShown = v;
    if (shell.repo && shell.route && shell.route.name === 'alerts' && !(shell.dirty && handling()) && !shell.busy && !document.querySelector('dialog[open]')) {
      var active = document.activeElement, inside = !!active && view.contains(active);
      again(); // a choice of this device not yet saved is kept
      if (inside && !view.contains(document.activeElement) && $('alerts-title')) $('alerts-title').focus(); // its line is gone
    }
  }

  var ALERTS = TABS.alerts.create({ root: window, now: function () { return shell.repo ? now() : new Date().toISOString(); }, say: say, open: openAlert,
    changed: alertsChanged, minute: paintCounts, follow: followSoon });

  // @relation(STO-0007, scope=function)
  // @relation(STO-0034, scope=function)
  function paintBar() {
    paintFolders();
    paintUnnoted();
    var open = !!shell.repo, nav = $('main-nav'), tenant = $('tenant'), who = $('who'), problems = $('problems-link');
    nav.hidden = tenant.hidden = who.hidden = $('bell').hidden = !open;
    problems.hidden = true;
    if (!open) { who.textContent = ''; return; } // nobody of a folder that is closed
    var m = shell.repo.model;
    tenant.textContent = m.settings.organisation || shell.storage.name;
    tenant.title = 'Data folder: ' + shell.storage.name;
    paintCounts();
    ALERTS.look();
    var count = m.problems.length;
    if (count) {
      var errors = m.problems.filter(function (p) { return p.level === 'error'; }).length;
      problems.hidden = false;
      problems.className = 'problems-link' + (errors ? ' has-errors' : '');
      problems.textContent = '⚠ ' + count + (count === 1 ? ' problem' : ' problems');
      problems.title = errors + (errors === 1 ? ' error, ' : ' errors, ') + (count - errors) + (count - errors === 1 ? ' warning' : ' warnings') + ' in the data folder';
    }
    var actor = W.actor(m, shell.who);
    H.put(who, html`<select data-who aria-label="Who am I?" title="Who you are: signs what you add and complete, and says which tasks are yours; your role decides what the page shows. Kept in this browser only: it is not a sign-in.">
<option value=""${H.attr('selected', !actor.person)}>Who am I?</option>
${W.options(m, TABS.names.compare_lower_icu).map(function (o) { return html`<option value="${o.id}"${H.attr('selected', o.id === actor.person)}>${o.label}</option>`; })}
</select> · ${W.roleText(m, actor)}${shell.readOnly ? ' · read only' : ''}`);
  }

  // The entry of the menu the view is under.
  // @relation(UI-0020, scope=function)
  function markNav(route) {
    var first = '#/' + (route.path.split('/')[1] || '');
    $('main-nav').querySelectorAll('a').forEach(function (a) {
      if (route.name !== 'notfound' && a.getAttribute('href') === first) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  // @relation(STO-0004, scope=function)
  // @relation(STO-0005, scope=function)
  function paintBanner() {
    if (!shell.repo) { banner.textContent = ''; return; }
    if (shell.demo) {
      H.put(banner, html`<p class="banner demo" role="note"><strong>Demonstration.</strong> The example data, in memory: you can change
them, nothing is saved anywhere, and reloading the page starts again from the example. <a href="?">Leave the demonstration</a></p>`);
    } else if (shell.readOnly) {
      H.put(banner, html`<p class="banner read-only" role="note"><strong>Read only.</strong> This browser can't write a folder, so
"${shell.storage.name}" is open for reading only and no control changes a record. The pages show the folder as it was when it
was chosen: a change made to it since shows once it is chosen again, and reloading the page asks for it again. To edit, open it in
Chrome or Edge.</p>`);
    } else banner.textContent = '';
  }

  /* ---------------- restricted folders (workspace.js): their states, attaching and detaching ---------------- */

  function folders() { return shell.repo && shell.repo.folders ? shell.repo.folders() : []; }

  // The entry of the folder open among those this browser remembers; null for the demonstration and for one of files.
  function remembered() { return shell.remembered && shell.folder === 'folder:' + shell.remembered.key ? shell.remembered : null; }

  // Every restricted folder that can't be used is said above every page, with the reason: its tasks are never missing
  // without a word. Drawn only when what it says changed, so that its buttons keep the keyboard.
  // @relation(UI-0038, scope=function)
  function paintFolders() {
    keepHad();
    var away = folders().filter(function (f) { return f.state === 'unavailable'; });
    var now = JSON.stringify(away.map(function (f) { return [f.key, f.message, f.shown, f.emptied]; }));
    if (now === shell.foldersShown) return;
    shell.foldersShown = now;
    H.put($('folder-states'), html`${away.map(function (f) {
      return html`<p class="banner read-only" role="status">${f.message}${f.shown ? '' : ' Until then its tasks are not shown and their reminders do not come.'}
<button type="button" data-action="retry-folder" data-key="${f.key}" aria-label="Try the folder ${f.label} again">Try again</button>${f.emptied
        ? html` <button type="button" data-action="empty-folder" data-key="${f.key}" aria-label="Go on with the folder ${f.label} empty">It is empty</button>` : ''}</p>`;
    })}`);
  }

  // What could not be written in the journal of a task that was saved (TSK-0018) is said above every page for as long as it
  // waits: it is only in the memory of this page. Drawn only when what it says changed.
  // @relation(TSK-0018, scope=function)
  function paintUnnoted() {
    var list = shell.repo ? Array.from(shell.repo.unnoted) : [], m = shell.repo ? shell.repo.model : null;
    var now = list.map(function (x) { var t = m.task.get(x[0]); return { id: x[0], title: t ? t.title : x[0], n: x[1].lines.length, why: x[1].why }; });
    var key = JSON.stringify(now), wait = now.filter(function (x) { return x.n; }), rest = now.length - 10;
    if (key === shell.unnotedShown) return;
    shell.unnotedShown = key;
    H.put($('journal-states'), now.length ? html`<div class="banner read-only" role="status">${now.slice(0, 10).map(function (x) {
      var name = html`<a href="${R.href('tasks:detail', { id: x.id })}">${x.title}</a>`;
      return x.n ? html`<p>“${name}” is saved, but ${x.n === 1 ? 'one line of its journal' : x.n + ' lines of its journal'} could not be written${x.why ? ': ' + x.why.replace(/\.$/, '') : ''}.</p>`
        : html`<p>“${name}” is saved, but what changed could not be noted in its journal: ${x.why.replace(/\.$/, '')}.</p>`;
    })}${rest > 0 ? html`<p>And ${rest} more.</p>` : ''}${wait.length ? html`<p>This is tried again with each save and each minute. Closing this page before then loses it.</p>` : ''}</div>` : html``);
  }

  // Which restricted folders have files, kept for the next time: one that then has none was lost, and is not a new one.
  // @relation(STO-0053, scope=function)
  function keepHad() {
    var e = remembered(), has = {}, differs = false;
    if (!e || !e.restricted) return;
    folders().forEach(function (f) { if (f.state !== 'unavailable') has[f.key] = f.files > 0; });
    var note = function (r) { return own(has, r.key) && !!r.had !== has[r.key] ? Object.assign({}, r, { had: has[r.key] }) : r; };
    e.restricted = e.restricted.map(function (r) { var n = note(r); if (n !== r) differs = true; return n; });
    if (differs) FOLDERS.change(e.key, function (list) { return list.map(note); });
  }

  // Restricted folders are of a data folder this browser can write and remember.
  function mayAttach() { return !!shell.repo && !!remembered() && TABS.storage.canPick && !shell.readOnly; }

  // The data folder through another repository, or with other folders. What was offered before (Undo) or typed is
  // forgotten: a task of a folder detached would be written back in the base.
  // @relation(STO-0053, scope=function)
  function use(repo) {
    offers.clear();
    shell.formState = shell.submitted = null;
    shell.dirty = false;
    shell.repo = repo;
    ALERTS.use(repo);
    paintBar();
    rerender();
  }

  // Another tab of this browser may have attached or detached a folder: what the browser remembers is read again at each
  // look and before anything is written, and this tab does the same. Without it a tab left behind would keep for the
  // worker the titles of a folder detached, and write in the base what names a list of a folder it does not know.
  // Only called where nothing else reads or writes. A form being typed in stays: its save is checked as any other.
  // `quiet`: an action is about to run, and the view is drawn after it.
  // @relation(STO-0056, scope=function)
  // @relation(SEC-0008, scope=function)
  async function follow(quiet) {
    var e = remembered(), was = shell.repo, now, gone, fresh, names = [];
    if (!e || shell.apart || Date.now() < unanswered) return false;
    try { now = await FOLDERS.attached(e.key); unanswered = 0; } catch (x) { unanswered = Date.now() + 60000; return false; } // it is not known: as it was
    if (!now || shell.repo !== was || remembered() !== e) return false;
    gone = folders().filter(function (f) { return !now.some(function (r) { return r.key === f.key; }); });
    fresh = now.filter(function (r) { return !folders().some(function (f) { return f.key === r.key; }); });
    if (!gone.length && !fresh.length) return false;
    var ws = was;
    if (!was.attach) {
      ws = new TABS.workspace.Workspace(shell.storage);
      try { await ws.load(); } catch (x) { return false; } // the reading that follows says it
    }
    for (var i = 0; i < gone.length; i++) { await ws.detach(gone[i].key); await ALERTS.forget(gone[i].key); names.push('“' + gone[i].label + '” was detached'); }
    (await ws.attachAll(restrictedOf({ restricted: fresh }))).forEach(function (f) { names.push('“' + f.label + '” was attached'); });
    if (shell.repo !== was) return false; // another folder was opened meanwhile
    e.restricted = now;
    ws = ws.folders().length ? ws : ws.base;
    if (quiet || shell.dirty || handling() || document.querySelector('dialog[open]')) {
      offers.clear();
      shell.repo = ws;
      ALERTS.use(ws);
      shell.stale = true; // drawn at a later look
      paintFolders();
    } else use(ws);
    say('The restricted folder ' + names.join('; ') + ' in another tab.', 'info');
    return true;
  }
  var unanswered = 0; // the browser's storage did not answer: not asked again before this moment
  // The same from a look at the alerts, which may come at any time: when something is under way, that does it.
  async function followSoon() {
    if (!shell.repo || shell.busy || shell.reading || shell.following) return;
    var done;
    shell.following = new Promise(function (resolve) { done = resolve; });
    try { await follow(); } finally { shell.following = null; done(); }
  }

  // @relation(STO-0053, scope=function)
  async function attachFolder() {
    if (shell.busy || !mayAttach()) return;
    var dirty = shell.dirty, typed = shell.formState, repo = shell.repo, handle;
    if (!(await mayLose('attaching a folder'))) return;
    try { handle = await FOLDERS.pickRestricted(); } catch (e) {
      shell.dirty = dirty; shell.formState = typed; // the form is still there
      if (!e || e.name !== 'AbortError') say('Could not use the folder: ' + (e && e.message ? e.message : String(e)), 'error');
      return;
    }
    if (shell.repo === repo) await exclusively(function () { return attach(handle); });
  }

  // @relation(STO-0051, scope=function)
  // @relation(STO-0053, scope=function)
  async function attach(handle) {
    await follow(true); // another tab may have attached this very folder
    var e = remembered(), name = '“' + TABS.workspace.labelFor(handle.name, []) + '”', was = shell.repo, at = await FOLDERS.place(e.handle, FOLDERS.restrictedOf(e), handle);
    if (at.what === 'base') { say(name + ' is the data folder that is open, so it can\'t be attached to itself.', 'error'); return; }
    if (at.what === 'attached') { say('That folder is already attached, as “' + at.name + '”.', 'error'); return; }
    if (at.what === 'inside' && !(await ask(function () {
      return DLG.confirm(name + ' is inside the data folder: whoever can open the data folder can open it too, unless it was given permissions of its own. Attach it anyway?', { danger: true, ok: 'Attach' });
    }))) return;
    var ws = was, f;
    if (!was.attach) {
      ws = new TABS.workspace.Workspace(shell.storage);
      try { await ws.load(); } catch (x) {
        var failure = E.readFailed(x, shell.storage.name, 'refresh');
        say(failure.text, 'error', null, failure.gone);
        return;
      }
    }
    var key = FOLDERS.newKey();
    f = await ws.attach({ key: key, name: handle.name, storage: new TABS.storage.FolderStorage(handle), had: false });
    if (f.state === 'unavailable') {
      await ws.detach(key);
      if (ws === was) { paintBar(); if (!shell.dirty) rerender(); }
      say(f.message + ' It was not attached.', 'error');
      return;
    }
    var entry = { key: key, name: handle.name, handle: handle, had: f.files > 0 }, add = function (list) { return list.concat(entry); };
    e.restricted = add(FOLDERS.restrictedOf(e));
    var kept = await FOLDERS.change(e.key, add);
    if (!kept) shell.apart = true; // what the browser remembers is not what is attached here
    use(ws);
    say('Attached the restricted folder “' + f.label + '”' + (f.files ? '.' : ', which has no list and no task yet.') +
      (kept ? '' : ' This browser did not keep it: attach it again the next time.'), kept ? 'success' : 'warning');
  }

  // @relation(STO-0053, scope=function)
  async function detachFolder(el) {
    var key = el.getAttribute('data-key'), repo = shell.repo, f = folders().filter(function (x) { return x.key === key; })[0];
    if (!f || shell.busy) return;
    if (!(await DLG.confirm('Detach the restricted folder “' + f.label + '”? Its lists and tasks are no longer shown on this device. Nothing in the folder is changed, and it can be attached again.', { danger: true, ok: 'Detach' }))) return;
    if (!(await mayLose('detaching a folder')) || shell.repo !== repo) return;
    await exclusively(async function () {
      var e = remembered(), without = function (list) { return list.filter(function (r) { return r.key !== key; }); }, kept = true;
      var forgot = await ALERTS.forget(key);
      await repo.detach(key);
      if (e) { e.restricted = without(FOLDERS.restrictedOf(e)); kept = await FOLDERS.change(e.key, without); }
      if (!kept) shell.apart = true;
      use(repo.folders().length ? repo : repo.base); // without any, everything is as with one folder
      say('Detached the restricted folder “' + f.label + '”.' + (kept ? '' : ' This browser could not note it, so it may be attached again when the data folder is opened.') +
        (forgot ? '' : ' The titles of its coming reminders could not be taken from this browser yet: keep this page open for a few minutes, or a notification may still show them.'), kept && forgot ? 'success' : 'warning');
    });
  }

  // `empty`: the person knows that the folder has no file, and it goes on as an empty one.
  // @relation(STO-0049, scope=function)
  // @relation(STO-0054, scope=function)
  async function retryFolder(el, empty) {
    var key = el.getAttribute('data-key'), repo = shell.repo, e = remembered();
    if (shell.busy || !folders().some(function (f) { return f.key === key; })) return;
    if (e) await FOLDERS.allow(FOLDERS.restrictedOf(e).filter(function (r) { return r.key === key; })); // first: it needs the click
    if (shell.repo !== repo) return;
    await exclusively(async function () {
      var f = await repo.retry(key, { empty: empty === true });
      paintBar();
      if (!shell.dirty) rerender();
      if (f.state === 'unavailable') say('The restricted folder “' + f.label + '” still can\'t be used.', 'error');
      else say('The restricted folder “' + f.label + '” was opened again.');
    });
  }
  async function emptyFolder(el) {
    if (await DLG.confirm('This folder had files when it was last used. If it was moved, or is not synchronised yet, put it back or wait, and try again. Go on with it empty only if you know that its tasks were deleted.', { danger: true, ok: 'It is empty' })) await retryFolder(el, true);
  }

  /* ---------------- return to the view one came from (UI-0014), with the hash's path and query ---------------- */

  var STACK = 'tabs.returnTo';
  function loadStack() { try { return RT.clean(JSON.parse(sessionStorage.getItem(STACK))); } catch (e) { return []; } }
  function saveStack(s) { try { sessionStorage.setItem(STACK, JSON.stringify(s)); } catch (e) { /* not kept: links keep their own address */ } }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function panelUrl() {
    var p = view.querySelector('#detail-panel');
    return p && !p.hidden ? p.getAttribute('data-panel-url') || '' : '';
  }

  // @relation(UI-0014, scope=function)
  function leaving(a) {
    var href = a.getAttribute('href') || '';
    if (href.indexOf('#/') !== 0 || !shell.route) return;
    var inner = {};
    view.querySelectorAll('[data-keep-scroll]').forEach(function (box) { inner[box.getAttribute('data-keep-scroll')] = [box.scrollLeft, box.scrollTop]; });
    saveStack(RT.leave(loadStack(), shell.route.url, window.scrollY, R.parse(href).url, inner, panelUrl()));
  }

  // After a view is drawn: scroll back to where it was left, point "‹ Back" links at the view to go back to.
  function arrived(route, isNew) {
    var stack = loadStack(), back = RT.arrive(stack, route.url);
    if (back.scroll !== null) {
      saveStack(back.stack);
      // the panel first: the page with it is as tall as it was when it was left, so the scroll is not cut
      if (back.panel && shell.panel) shell.panel.reopen(back.panel, { restore: true });
      window.scrollTo(0, back.scroll);
      view.querySelectorAll('[data-keep-scroll]').forEach(function (box) {
        var at = back.inner[box.getAttribute('data-keep-scroll')];
        if (at) { box.scrollLeft = at[0]; box.scrollTop = at[1]; }
      });
      stack = back.stack;
    } else if (isNew) window.scrollTo(0, 0);
    view.querySelectorAll('a[data-back], a[data-back-own]').forEach(function (a) {
      var target = a.hasAttribute('data-back') ? RT.backTarget(stack, route.url) : RT.backTargetOwn(stack, R.parse(a.getAttribute('href')).url);
      if (target) a.setAttribute('href', '#' + target);
    });
  }

  /* ---------------- views ---------------- */

  function pageOf(route) {
    if (route.name === 'notfound') return TABS.pages.notfound;
    return own(TABS.pages, route.name) ? TABS.pages[route.name] : TABS.pages.placeholder;
  }

  // The texts of the files the forms of a view were drawn from, by the view's address: {'task:n1': text or null}. The
  // page asks for them with ctx.seen while it draws, and with the same words when the form is sent (STO-0045).
  var drawnFrom = {};
  // @relation(STO-0045, scope=function)
  function seenIn(url, drawing) {
    return function (kind, id) {
      var key = kind + ':' + (id || ''), texts = drawnFrom[url] || {};
      if (own(texts, key)) return texts[key];
      // asked only now, it would be the text as it is, not the one the form shows: a mistake of the page, said at once
      if (!drawing()) throw new Error('The page did not ask for ctx.seen(' + key + ') when it was drawn.');
      texts[key] = shell.repo.seen(kind, id);
      return texts[key];
    };
  }

  // The files as each view was drawn from them, by its address: what an action of a row was decided on. The repository may
  // read them again without the view being drawn (a box being typed in has the keyboard).
  var drawnOver = {};

  // What was typed in the form of the view at `url` and is not saved, or null.
  function typedAt(url) { return shell.formState && shell.formState.url === url ? shell.formState : null; }

  // What a page is given (Architecture.md, "How a page is built").
  // `redraw`: the view is drawn again where it stands (a refresh, an action, "Who am I?"), not reached by navigation.
  // `by`: {visit, over, form}: where the person acted, when it is not now (owner).
  function context(route, inPanel, redraw, by) {
    var m = shell.repo.model, actor = W.actor(m, shell.who), form = typedAt(route.url), attached = folders(), at = { url: route.url, visit: by ? by.visit : shell.visit, form: by && by.form };
    var ctx = {
      repo: shell.repo, model: m, route: route, actor: actor, can: W.permissions(actor, shell.readOnly),
      // `can` is of the data folder; a record of a restricted folder is changed only when that folder can be written
      // @relation(UI-0037, scope=line)
      canEdit: function (record) { return W.canEdit(m, actor, shell.readOnly, attached, record); },
      folders: attached, canAttach: mayAttach(),
      readOnly: shell.readOnly, demo: shell.demo, folderName: shell.storage.name, folderKey: shell.folder, version: TABS.version,
      panel: !!inPanel, redraw: !!redraw, drawing: false,
      now: now(), today: today, form: form,
      // The values a form shows: the record's, or what was typed when it was refused. After "Put back what I typed"
      // only the fields changed are the person's, so that the rest shows the record as it is now (UI-0032).
      fill: function (name, stored) { return !form || form.name !== name ? stored : form.partial ? Object.assign({}, stored, form.values) : form.values; },
      errors: function (name) { return form && form.name === name ? form.errors : {}; },
      seen: seenIn(route.url, function () { return ctx.drawing; }),
      // The text of a record's file that the view was drawn from, for an action of a row (STO-0047).
      // @relation(STO-0047, scope=line)
      shown: function (kind, id) { return by && by.over ? shell.repo.seen(kind, id, by.over) : undefined; },
      href: R.href, withQuery: function (changes, keepPage) { return R.withQuery(route, changes, keepPage); },
      back: function (fallback) { var t = RT.backTarget(loadStack(), route.url); return t ? '#' + t : fallback; },
      // the view of page `hash` left last, with its sort, search and page (UI-0014), else `hash` itself
      backTo: function (hash) { var t = RT.backTargetOwn(loadStack(), R.parse(hash).url); return t ? '#' + t : hash; },
      run: function (fn, opts) { return run(fn, opts, at); },
      done: function (text, hash, tag, button) { return done(text, hash, tag, button, at); },
      say: say, go: go, render: function () { again(); }, alerts: ALERTS
    };
    return ctx;
  }

  // A page that wires its own markup (drag and drop) has `mount(view, ctx)`: called once its markup is in the document,
  // it returns what undoes it, called before the view is drawn again or left; or {undo, read}, `read` being called after a
  // reading of the folder that did not draw the view again: for what a page shows and the model does not have. The side
  // panel has its own.
  // @relation(TSK-0021, scope=function)
  var mounted = { view: null, panel: null };
  function unmountOne(where) {
    var x = mounted[where], fn = x && (typeof x === 'function' ? x : x.undo);
    mounted[where] = null;
    if (fn) { try { fn(); } catch (e) { console.error(e); } }
  }
  function unmount() { unmountOne('panel'); unmountOne('view'); }
  function readAgain() { ['view', 'panel'].forEach(function (k) { if (mounted[k] && mounted[k].read) mounted[k].read(); }); }

  function draw(target, route, inPanel, redraw) {
    var page = pageOf(route), ctx = context(route, inPanel, redraw), body, form = ctx.form;
    if (inPanel) unmountOne('panel');
    if (!inPanel) { shell.drawn = shell.repo.model; shell.stale = false; shell.refused = null; }
    if (form) shell.refused = form; // its fields are drawn as typed: only `changed` says that they were
    // a form shown again is still the one drawn from the older text
    drawnFrom[route.url] = form && form.seen ? form.seen : {};
    drawnOver[route.url] = new Map(shell.repo.files);
    ctx.drawing = true;
    try {
      body = page.render(ctx);
      if (!inPanel) {
        shell.title = (page.title ? page.title(ctx) : 'TABS') + ' · ' + (shell.repo.model.settings.organisation || shell.storage.name);
        paintTitle();
      }
    } catch (e) {
      console.error(e);
      page = {};
      body = html`<h1>This page could not be shown</h1><p class="msg error">${e && e.message ? e.message : String(e)}</p>`;
    }
    ctx.drawing = false;
    H.put(target, inPanel ? html`${DP.bar('#' + route.url)}${body}` : body);
    if (page.mount) {
      try { mounted[inPanel ? 'panel' : 'view'] = page.mount(target, ctx) || null; } catch (e) { console.error(e); H.put(target, html`<h1>This page could not be drawn</h1><p class="msg error">${e && e.message ? e.message : String(e)}</p>`); }
    }
    // errors of a refused form that none of its fields shows
    if (form && !form.shown) {
      form.shown = true;
      var left = E.leftOver(form.errors, form.fields);
      if (left) say(left, 'error');
      var wrong = target.querySelector('.has-error input, .has-error select, .has-error textarea');
      if (wrong) wrong.focus();
    }
    return page;
  }

  // A view drawn again where it stands loses its elements: which had the focus, and what was typed in a form that is
  // no record's (`data-keep`: the box of quick add), are put back.
  // @relation(UI-0026, scope=function)
  function standing() {
    var active = document.activeElement, id = active && active.id && view.contains(active) ? active.id : null, kept = [];
    view.querySelectorAll('form[data-keep]').forEach(function (f) { kept.push([f.getAttribute('data-form'), F.values(f)]); });
    return function () {
      view.querySelectorAll('form[data-keep]').forEach(function (f) {
        kept.filter(function (k) { return k[0] === f.getAttribute('data-form'); }).forEach(function (k) {
          Array.prototype.forEach.call(f.elements, function (el) { if ((el.type === 'text' || el.tagName === 'SELECT') && own(k[1], el.name)) el.value = k[1][el.name]; });
        });
      });
      var el = id ? $(id) : null;
      if (el && view.contains(el) && (!document.activeElement || !view.contains(document.activeElement))) el.focus({ preventScroll: true });
    };
  }

  // Draw the current route; `isNew`: reached by navigation (scroll to the top, or back to where it was left).
  // The same view drawn again keeps its side panel open on the item it shows (UI-0026); otherwise the panel is closed.
  // @relation(UI-0026, scope=function)
  function render(isNew) {
    if (!shell.repo) return;
    var route = R.parse(location.hash), same = !isNew && shell.route && shell.route.url === route.url;
    var before = same && shell.panel ? shell.panel.state() : null, putBack = same ? standing() : null;
    if (isNew) { shell.visit++; drawnFrom = {}; drawnOver = {}; }
    shell.route = route;
    shell.day = today();
    document.body.classList.remove('has-panel'); // the view is drawn with its panel closed; wire() opens it again
    unmount();
    markNav(route);
    shell.page = draw(view, route, false, !isNew);
    shell.panel = DP.wire(view, function (panel, hash) { draw(panel, R.parse(hash), true); }, before, function (next) {
      if (!shell.dirty) { next(); return; } // at once: a click that loses nothing waits for nothing
      mayLose('leaving the panel').then(function (yes) { if (yes) next(); });
    });
    // what was typed and refused is still not saved
    shell.dirty = !!(typedAt(route.url) || (before && typedAt(before.url)));
    arrived(route, isNew);
    if (putBack) putBack();
  }
  function rerender() { render(false); }

  // The view drawn again without losing what is typed in its forms, but for the one named `except` (just saved, refused
  // or taken back, which the shell deals with apart).
  // @relation(UI-0032, scope=function)
  function again(except) {
    var records = 'form[data-form]:not([data-form="table-filter"]):not([data-keep])', form = shell.refused, kept = [];
    if (shell.dirty) {
      view.querySelectorAll(records).forEach(function (f) {
        var name = f.getAttribute('data-form'), changes = name === except ? {} : F.changes(f, form && form.name === name ? form.changed : []);
        if (Object.keys(changes).length) kept.push([name, changes]);
      });
    }
    rerender();
    if (!kept.length) return;
    view.querySelectorAll(records).forEach(function (f) {
      kept.forEach(function (k) { if (k[0] === f.getAttribute('data-form')) { F.putBack(f, k[1]); shell.dirty = true; } });
    });
  }

  // Is what is typed only in a box beside the record (`data-apart`: an entry of a journal)? It holds no version of the
  // record, so the view is drawn again around it, which keeps what is typed (`again`).
  // @relation(TSK-0022, scope=function)
  function apart() {
    var form = shell.refused, some = false;
    var others = Array.prototype.some.call(view.querySelectorAll('form[data-form]:not([data-form="table-filter"]):not([data-keep])'), function (f) {
      if (f.hasAttribute('data-apart')) { some = true; return false; }
      return Object.keys(F.changes(f, form && form.name === f.getAttribute('data-form') ? form.changed : [])).length > 0;
    });
    return some && !others;
  }

  function go(hash) {
    if (hash === null || hash === undefined) { rerender(); return; }
    if (location.hash === hash || (hash === '#/' && !location.hash)) rerender(); else location.hash = hash;
  }

  // Has the person left the view of `at` for another?
  function moved(at) { return !!at && at.visit !== shell.visit; }

  // After an action that succeeded: a confirmation, which may offer something ({label, run(ctx)}: Undo), and the view to
  // show (null: this one, drawn again). A person who left meanwhile stays where they are, with what they type.
  function done(text, hash, tag, button, at) {
    if (text) say(text, tag || 'success', null, false, button);
    paintBar();
    if (moved(at)) { if (!shell.dirty) rerender(); return; }
    if (!hash) {
      // an action beside a form being typed in (Undo in a message): the form stays as it is
      if (shell.dirty && !(at && at.form) && !apart()) return;
      if (!at || !shell.formState || shell.formState.name === at.form) shell.formState = null;
      again(at && at.form);
      return;
    }
    shell.formState = null;
    shell.dirty = false;
    go(hash);
  }

  /* ---------------- running a service: one way to show every refusal (ui/errors.js) ---------------- */

  // The repository with every save forced: "Overwrite" after a conflict (STO-0006).
  function forcing(repo) {
    var p = Object.create(repo);
    p.save = function (changes, opts) { return repo.save(changes, Object.assign({}, opts, { force: true })); };
    p.refresh = function (opts) { return repo.refresh(opts); };
    ['load', 'journal', 'changeJournal', 'removeJournal'].forEach(function (k) { p[k] = function () { return repo[k].apply(repo, arguments); }; });
    return p;
  }

  // While an action runs the page says so, once it takes long enough to be seen (shell.css).
  // @relation(UI-0034, scope=function)
  function working(on) {
    document.body.classList[on ? 'add' : 'remove']('working');
    view.setAttribute('aria-busy', String(on));
  }

  // `fn(repo, to)` calls a service; `to`: the folder the person agreed to move the task to, once asked (TSK-0013); opts {form, values, fields}: the form to show again with the errors of a FormError.
  // Returns the service's result (true when it gives none), or false when it was refused.
  // @relation(STO-0006, scope=function)
  // @relation(UI-0003, scope=function)
  function run(fn, opts, at) { return exclusively(async function () {
    await follow(true);
    try { return await attempt(fn, shell.repo, opts || {}, at); } finally { paintUnnoted(); }
  }); }

  // One thing at a time, after a reading under way.
  async function exclusively(fn) {
    if (shell.busy || !shell.repo) return false; // a second click while the first runs
    shell.busy = true;
    var free;
    shell.idle = new Promise(function (resolve) { free = resolve; });
    working(true);
    clearMessages();
    try {
      if (shell.following) await shell.following;
      if (shell.reading) await shell.reading; // or the save would find the folder read again under it
      return await fn();
    } finally {
      shell.busy = false;
      working(false);
      free();
    }
  }

  async function attempt(fn, repo, opts, at, asked) {
    try {
      var result = await fn(repo);
      return result === undefined ? true : result;
    } catch (e) {
      return await failed(e, fn, repo, opts, at, asked);
    }
  }

  async function ask(question) {
    working(false); // it is the person's turn
    var answer = await question();
    working(true);
    return answer;
  }

  // @relation(UI-0021, scope=function)
  // @relation(UI-0032, scope=function)
  // @relation(STO-0044, scope=function)
  // @relation(TSK-0013, scope=function)
  async function failed(e, fn, repo, opts, at, asked) {
    var d = E.describe(e, repo.model);
    if (d.unexpected) console.error(e);
    var sent = shell.submitted && shell.submitted.url === at.url && shell.submitted.name === opts.form ? shell.submitted : null;
    // what was typed, to be shown again: `errors` of the fields; the texts the form was drawn from stay (STO-0045)
    var typed = function (errors) {
      shell.formState = { url: at.url, name: opts.form, values: opts.values || {}, errors: errors, fields: opts.fields || [],
        changed: sent ? Object.keys(sent.changes) : [], seen: (sent && sent.seen) || drawnFrom[at.url] || {}, shown: false };
    };
    if (d.show === 'form' && opts.form) {
      typed(d.errors);
      if (moved(at)) say(d.text, 'error'); else again(opts.form);
      return false;
    }
    if (d.show === 'move' && !asked) {
      // with a journal that would be read by others: with it, without it, or not at all (TSK-0020)
      var agreed = await ask(function () { return d.journal ? DLG.ask(d.text, journalChoices(d.copy)) : DLG.confirm(d.text + ' Move it?', { ok: 'Move', danger: true }); });
      if (moved(at)) return false;
      if (agreed) return await attempt(function (r) { return fn(r, d.to, d.journal ? agreed : undefined); }, repo, opts, at, true);
      asSaved(opts); // a form stays as it was typed
      return false;
    }
    if (d.show === 'conflict') {
      var choice = await ask(function () { return DLG.conflict(d.text, d.overwrite); });
      if (moved(at)) return false; // the page asked about was left: nobody answered
      if (choice === 'overwrite' && d.overwrite) return await attempt(fn, forcing(repo), opts, at, asked);
      if (choice === 'reload') await reloaded(opts, sent, at); else asSaved(opts);
      return false;
    }
    say(d.text, 'error', d.links, d.gone);
    if ((d.keep || opts.keep) && opts.form && !moved(at)) typed({}); // opts.keep: a text too long to be typed again
    // read again, or written in part: show it as it is
    if (d.reload) { paintBar(); if (!moved(at) || !shell.dirty) again(opts.form); } else asSaved(opts);
    return false;
  }

  // @relation(TSK-0020, scope=function)
  function journalChoices(copy) {
    return [{ label: copy ? 'Remove with its journal' : 'Move without the journal', value: 'without', cls: 'danger default' },
      { label: copy ? 'Remove, keep its journal' : 'Move with the journal', value: 'with', cls: 'danger' }, { label: 'Cancel', value: null }];
  }

  // An action refused from a box or a choice of the page (not a form of a record) leaves it as the person set it: it
  // is drawn again, so that the page shows what is saved.
  function asSaved(opts) { if (!opts.form && (!shell.dirty || apart())) again(); }

  // "Reload" after a conflict: the folder as it is now, and what the person had changed one click away.
  // @relation(UI-0032, scope=function)
  async function reloaded(opts, sent, at) {
    try { await shell.repo.refresh(); } catch (e) {
      var failure = E.readFailed(e, shell.storage.name, 'refresh');
      say(failure.text, 'error', null, failure.gone);
      return; // the page stays as it is, with what was typed
    }
    paintBar();
    if (moved(at)) { if (!shell.dirty) rerender(); return; }
    shell.formState = null;
    again(opts.form);
    var values = sent && sent.changes;
    if (!values || !Object.keys(values).length) { say('The folder was read again; your change was not saved.', 'info'); return; }
    say('The folder was read again; your change was not saved.', 'warning', null, false, { label: 'Put back what I typed', run: function () {
      if (moved(at)) return;
      shell.formState = { url: at.url, name: opts.form, values: values, partial: true, errors: {}, fields: opts.fields || [], changed: Object.keys(values), seen: null, shown: true };
      again(opts.form);
    } });
  }

  /* ---------------- refresh when the window gets the focus (STO-0006) ---------------- */

  // @relation(STO-0006, scope=function)
  // @relation(STO-0035, scope=function)
  async function refreshNow() {
    if (!shell.repo || shell.reading || shell.busy || document.querySelector('dialog[open]')) return;
    if (shell.following) { await shell.following; return await refreshNow(); }
    paintCounts(); // a due time, or midnight, may have passed
    // a form being typed in keeps the page as it is: its save finds a change made elsewhere and asks
    if (shell.dirty && !apart()) { ALERTS.look(); return; }
    var repo = shell.repo, before = repo.model, done;
    shell.reading = new Promise(function (resolve) { done = resolve; });
    try {
      ALERTS.look(); // it leaves to this reading what another tab attached or detached
      if (await follow()) { repo = shell.repo; before = repo.model; }
      var out = await repo.refresh();
      if (shell.repo !== repo) return; // another folder was opened meanwhile
      if (out && out.folders) shell.stale = true; // a restricted folder went away or came back
      paintFolders();
      paintUnnoted(); // what waited may have been written now
      if (refreshError) { refreshError.remove(); refreshError = null; }
      var changed = repo.model !== before;
      if (!changed && !shell.stale && repo.model === shell.drawn) {
        if (shell.day !== today() && !shell.dirty && !handling()) rerender(); else readAgain();
        return;
      }
      paintBar();
      // drawing the view ends a drag and closes a choice: it is drawn at a later look
      if (handling()) return;
      var states = shell.stale;
      if (shell.dirty && !apart()) tell('Files of the data folder changed outside the application. The page shows them once this form is saved or left.');
      else { again(); tell(states ? 'A restricted folder went away or came back; the page shows what can be read now.' : 'The data folder changed outside the application; the page shows it now.'); }
    } catch (e) {
      if (shell.repo !== repo) return;
      // @relation(STO-0037, scope=line)
      var failure = E.readFailed(e, shell.storage.name, 'refresh');
      // said once while it lasts, not again each minute
      if (refreshError && refreshFailed === failure.text) return;
      if (refreshError) refreshError.remove();
      refreshFailed = failure.text;
      refreshError = say(failure.text, 'error', null, failure.gone);
    } finally {
      shell.reading = null;
      done();
    }
  }
  // Is the person in the middle of something that drawing the view again would end: a task being dragged, a list of
  // choices open or a box being typed in? The box of quick add is kept as it is (`data-keep`).
  // @relation(SYN-0001, scope=function)
  function handling() {
    if (view.querySelector('.dragging')) return true;
    var el = document.activeElement;
    if (el && el.tagName === 'SELECT' && shell.chosen) return false; // chosen, and only left with the keyboard
    if (!el || !/^(SELECT|TEXTAREA|INPUT)$/.test(el.tagName) || /^(checkbox|radio|button|submit)$/.test(el.type)) return false;
    return !el.closest('form[data-keep]');
  }

  function pageSeen() { return document.visibilityState === 'visible'; }

  // What a reading found, said to the person; while nobody sees the page it waits, each text once, or a day away would
  // leave a message for every change.
  var untold = { storage: null, texts: [] };
  // @relation(SYN-0001, scope=function)
  function tell(text) {
    if (untold.storage !== shell.storage) untold = { storage: shell.storage, texts: [] };
    untold.texts = untold.texts.filter(function (t) { return t !== text; });
    if (pageSeen()) say(text, 'info');
    else untold.texts.push(text);
  }
  // @relation(SYN-0001, scope=function)
  async function seenAgain() {
    await refreshNow();
    if (shell.reading) await shell.reading; // begun by the focus, which comes with it
    if (!pageSeen()) return;
    var texts = untold.storage === shell.storage ? untold.texts : [];
    untold = { storage: null, texts: [] };
    texts.forEach(function (t) { say(t, 'info'); });
  }

  // Each minute: what others changed in a shared folder reaches the views and the reminders, which also come while the
  // page is hidden. Then nobody is in the middle of anything: the folder is read, and only the drawing waits.
  // @relation(SYN-0001, scope=function)
  setInterval(function () {
    if (!pageSeen() || !handling()) refreshNow();
  }, 60000);
  window.addEventListener('focus', refreshNow);
  document.addEventListener('visibilitychange', function () { if (pageSeen()) seenAgain(); });

  /* ---------------- what is typed is not lost without asking (UI-0032) ---------------- */

  // True when nothing typed would be lost, or the person agrees to lose it.
  // @relation(UI-0032, scope=function)
  async function mayLose(what) {
    if (!shell.dirty) return true;
    if (!(await DLG.confirm('The form has changes that are not saved: ' + what + ' loses them.', { danger: true, ok: 'Lose them' }))) return false;
    shell.dirty = false;
    shell.formState = null;
    return true;
  }
  // @relation(UI-0032, scope=line)
  window.addEventListener('beforeunload', function (ev) { if (shell.dirty) { ev.preventDefault(); ev.returnValue = ''; } });

  /* ---------------- a new version of the application (UI-0028) ---------------- */

  // sw-register.js says that a new version is ready. Nothing is open on the start view: it reloads. Elsewhere the page
  // offers to reload, and asks first when that loses something (a form being typed in, the demonstration's changes).
  // @relation(UI-0028, scope=function)
  function updateReady() {
    if (!shell.repo && !shell.busy && !document.querySelector('dialog[open]')) { location.reload(); return; }
    H.put($('update'), html`<p class="banner update" role="status"><strong>A new version of TABS is ready.</strong>
Reload the page to use it; the page may then ask to reopen the data folder. <button type="button" data-action="reload-app">Reload</button></p>`);
  }
  // @relation(UI-0028, scope=function)
  async function reloadApp() {
    var loses = shell.dirty ? 'The form has changes that are not saved: reloading the page loses them.'
      : shell.demo ? 'Reloading starts the demonstration again from the example data: the changes made in it are lost.' : '';
    if (loses && !(await DLG.confirm(loses + ' Reload anyway?', { danger: true, ok: 'Reload' }))) return;
    shell.dirty = false; // answered: the browser does not ask again
    location.reload();
  }
  document.addEventListener('tabs-update', updateReady);

  /* ---------------- opening a folder (STO-0001, STO-0003, STO-0004, STO-0005) ---------------- */

  function forget() {
    unmount();
    ALERTS.close();
    shell.formState = shell.submitted = null;
    shell.dirty = false;
    offers.clear();
    clearMessages();
  }

  // @relation(STO-0003, scope=function)
  function showStart(error) {
    forget();
    shell.repo = shell.storage = shell.route = shell.panel = null;
    shell.demo = shell.readOnly = false;
    document.body.classList.remove('has-panel');
    paintBar(); paintBanner();
    shell.title = document.title = 'TABS';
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

  // The restricted folders of an entry, as open() takes them.
  function restrictedOf(entry) {
    return FOLDERS.restrictedOf(entry).map(function (r) { return { key: r.key, name: r.name, had: !!r.had, storage: new TABS.storage.FolderStorage(r.handle) }; });
  }

  // The folder is shown only once it was read: a load that fails goes back to the start view with the reason. One of the
  // restricted folders (opts.restricted) that fails is only unavailable. Without any it is a plain Repo.
  // @relation(STO-0001, scope=function)
  async function open(storage, folderKey, opts) {
    var restricted = (opts && opts.restricted) || [], repo = restricted.length ? new TABS.workspace.Workspace(storage) : new TABS.repo.Repo(storage);
    // @relation(STO-0057, scope=line)
    var slow = null, late = function () { say('Waiting for the restricted folders. One that does not answer in half a minute is left out for now.', 'info'); };
    try {
      await repo.load();
      if (restricted.length) {
        slow = setTimeout(late, 3000);
        await repo.attachAll(restricted);
      }
    } catch (e) {
      showStart(E.readFailed(e, storage.name, 'load').text); // a folder gone is said so, with Reopen and Choose (STO-0037)
      return;
    } finally { clearTimeout(slow); }
    forget();
    shell.repo = repo; shell.storage = storage; shell.folder = folderKey; shell.apart = false; shell.demo = !!(opts && opts.demo); shell.readOnly = !!storage.readOnly;
    try { shell.who = localStorage.getItem(W.key(folderKey)); } catch (e) { shell.who = null; }
    // the demonstration starts as someone who may change everything (STO-0005); the person can choose another
    if (shell.demo && !W.chosen(repo.model, shell.who)) shell.who = Object.keys(repo.model.settings.roles).filter(function (id) { return W.roleOf(repo.model, id) === 'admin'; })[0] || null;
    paintBar(); paintBanner();
    render(true);
    await ALERTS.open({ repo: repo, key: folderKey, demo: shell.demo, person: function () { return shell.repo ? W.chosen(shell.repo.model, shell.who) : null; } });
  }

  async function chooseFolder() {
    var dirty = shell.dirty, typed = shell.formState;
    if (shell.busy || !(await mayLose('choosing another folder'))) return;
    try {
      var picked = await FOLDERS.pick();
      await FOLDERS.allow(FOLDERS.restrictedOf(picked));
      shell.remembered = picked;
      await open(new TABS.storage.FolderStorage(picked.handle), 'folder:' + picked.key, { restricted: restrictedOf(picked) });
    } catch (e) {
      if (e && e.name === 'AbortError') { shell.dirty = dirty; shell.formState = typed; return; } // the chooser was closed: the form is still there
      showStart('Could not use the folder: ' + (e && e.message ? e.message : String(e)));
    }
  }

  // One click asks for the data folder and then for each restricted folder; one the browser wants another click for is
  // unavailable, with "Try again".
  // @relation(STO-0003, scope=function)
  // @relation(STO-0054, scope=function)
  async function reopenFolder() {
    var r = shell.remembered;
    if (!r) return;
    try {
      r = shell.remembered = await FOLDERS.reopen(r);
      await FOLDERS.allow(FOLDERS.restrictedOf(r));
      await open(new TABS.storage.FolderStorage(r.handle), 'folder:' + r.key, { restricted: restrictedOf(r) });
    } catch (e) {
      showStart(e && e.message ? e.message : String(e));
    }
  }

  // @relation(STO-0004, scope=function)
  function openFiles(input) {
    if (!input.files || !input.files.length) return;
    var storage = new TABS.storage.FileListStorage(input.files);
    open(storage, 'files:' + storage.name);
  }

  async function closeFolder() {
    if (shell.busy || !(await mayLose('closing the folder'))) return;
    if (shell.demo) { location.href = '?'; return; } // never the path: `//site/` in it is another site
    showStart();
  }

  /* ---------------- events, by delegation (SEC-0003) ---------------- */

  // The page and the context of the element: the side panel draws another route than the view. Asked when the person
  // acts: after a question or a wait the view may be another, or drawn again from newer files. `form`: the form sent.
  // @relation(STO-0047, scope=function)
  function owner(el, form) {
    var panel = el.closest && el.closest('#detail-panel');
    var route = panel ? R.parse('#' + panel.getAttribute('data-panel-url')) : shell.route;
    var by = { visit: shell.visit, over: drawnOver[route.url], form: form }, repo = shell.repo;
    return {
      page: pageOf(route), context: function () { return context(route, !!panel, false, by); },
      // is the page the person acted on still the one shown?
      stands: function () {
        if (shell.repo === repo && !moved(by)) return true;
        if (shell.repo) say('The page changed while the question was open, so nothing was done.', 'info');
        return false;
      }
    };
  }

  // @relation(UI-0033, scope=function)
  async function takeOffer(el) {
    var key = el.getAttribute('data-offer');
    while (shell.busy) await shell.idle; // or it would be used up and do nothing
    var run = offers.get(key);
    offers.delete(key); // once: a second press finds nothing
    if (run && shell.repo) run(context(shell.route, false));
  }

  var SHELL_ACTIONS = { 'choose-folder': chooseFolder, 'reopen-folder': reopenFolder, 'close-folder': closeFolder, 'reload-app': reloadApp, offer: takeOffer,
    'attach-folder': attachFolder, 'detach-folder': detachFolder, 'retry-folder': function (el) { return retryFolder(el); }, 'empty-folder': emptyFolder };

  async function act(el, ev) {
    var name = el.getAttribute('data-action'), o = shell.repo ? owner(el) : null; // before the question and the wait
    if (el.hasAttribute('data-confirm') && (!(await DLG.confirm(el.getAttribute('data-confirm'), { danger: true })) || (o && !o.stands()))) return;
    if (own(SHELL_ACTIONS, name)) { await SHELL_ACTIONS[name](el); return; }
    if (!o) return;
    // a box ticked while another action runs already shows its tick: it waits; a second press of a button is dropped (run)
    while (ev.type === 'change' && shell.busy) await shell.idle;
    if (shell.repo && own(o.page.actions, name)) await o.page.actions[name](o.context(), el, ev);
  }

  // A link to another view of the application, followed by a plain click.
  function follows(ev, a) {
    return a && !ev.button && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && !ev.altKey && !a.hasAttribute('data-action') &&
      (a.getAttribute('href') || '').indexOf('#/') === 0;
  }

  document.addEventListener('click', async function (ev) {
    if (ev.defaultPrevented) return;
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (follows(ev, a)) {
      var back = a.hasAttribute('data-back') || a.hasAttribute('data-back-own');
      if (shell.dirty) { // the link waits for the answer
        ev.preventDefault();
        if (!(await mayLose('leaving this page'))) return;
        if (!back) leaving(a);
        go(a.getAttribute('href'));
      } else if (!back) leaving(a);
      return;
    }
    var el = ev.target.closest && ev.target.closest('[data-action]');
    if (!el || el.tagName === 'INPUT' || el.tagName === 'SELECT') return; // those act when they change
    ev.preventDefault();
    await act(el, ev);
  });

  // The fields of a filter go to the address, so that it can be kept and come back to (UI-0014, UI-0019).
  // @relation(UI-0019, scope=function)
  function filterBy(form) {
    var changes = {}, values = F.values(form);
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) changes[el.name] = own(values, el.name) ? values[el.name] : null; });
    go(owner(form).context().withQuery(changes));
  }

  document.addEventListener('submit', async function (ev) {
    var form = ev.target;
    if (!form || !form.matches || !form.matches('form[data-form]')) return;
    ev.preventDefault(); // nothing is sent anywhere (the policy forbids it: form-action 'none')
    if (!shell.repo) return;
    var name = form.getAttribute('data-form'), values = F.values(form);
    if (name === 'table-filter') { filterBy(form); return; }
    // the button pressed, with its name and value, as a browser sends it
    var by = ev.submitter;
    if (by && by.name && !by.disabled && by.form === form) values[by.name] = by.value;
    var o = owner(form, name);
    if (form.hasAttribute('data-confirm') && (!(await DLG.confirm(form.getAttribute('data-confirm'), { danger: true })) || !o.stands())) return;
    var ctx = o.context(), before = ctx.form && ctx.form.name === name ? ctx.form.changed : [];
    if (!own(o.page.forms, name)) return;
    if (shell.busy) return; // the same form, sent twice
    shell.submitted = { url: ctx.route.url, name: name, changes: F.changes(form, before), seen: drawnFrom[ctx.route.url] };
    await o.page.forms[name](ctx, values, form);
  });

  // @relation(STO-0007, scope=function)
  // @relation(STO-0033, scope=function)
  async function chooseWho(id) {
    if (!(await mayLose('changing who you are'))) { paintBar(); return; }
    shell.who = id || null;
    try { if (shell.who) localStorage.setItem(W.key(shell.folder), shell.who); else localStorage.removeItem(W.key(shell.folder)); } catch (e) { /* this page only */ }
    paintBar();
    rerender();
    var box = document.querySelector('select[data-who]');
    if (box) box.focus(); // it was drawn again under the person's hand
  }

  document.addEventListener('change', async function (ev) {
    var t = ev.target;
    if (t.tagName === 'SELECT') shell.chosen = true;
    if (t.matches('select[data-who]')) await chooseWho(t.value);
    else if (t.matches('input[data-change="open-files"]')) openFiles(t);
    else if (t.matches('form[data-form="table-filter"] select, form[data-form="table-filter"] input[type="checkbox"]')) filterBy(t.form);
    else if (t.matches('input[data-action], select[data-action]')) await act(t, ev);
  });

  // A list of choices keeps the keyboard after the choice: the person is no longer in it until they touch it again.
  // @relation(SYN-0001, scope=line)
  ['keydown', 'pointerdown'].forEach(function (type) { document.addEventListener(type, function () { shell.chosen = false; }, true); });

  // A change to a form of a record is something to lose; a filter and the box of quick add are not.
  document.addEventListener('input', function (ev) {
    if (ev.target.closest && ev.target.closest('#view form[data-form]:not([data-form="table-filter"]):not([data-keep])')) shell.dirty = true;
  });

  window.addEventListener('hashchange', function () {
    if (!shell.repo) return;
    DLG.close(); // a question about the page left (Back does not wait for it)
    clearMessages();
    if (shell.formState && shell.formState.url !== R.parse(location.hash).url) shell.formState = null;
    render(true);
  });

  // The menubar's height for what sticks below it (UI-0017).
  // @relation(UI-0017, scope=function)
  (function () {
    var bar = document.querySelector('header.top');
    function publish() { document.documentElement.style.setProperty('--top-h', bar.getBoundingClientRect().height + 'px'); }
    publish();
    if (window.ResizeObserver) new ResizeObserver(publish).observe(bar); else window.addEventListener('resize', publish);
  })();

  /* ---------------- start ---------------- */

  (async function start() {
    // @relation(SEC-0007, scope=line)
    if (window.top && window.top !== window) {
      paintBar();
      H.put(view, html`<div class="start"><h1>TABS</h1><p class="msg error">TABS does not run inside another page, which could make you press its buttons unseen.</p>
<p><a href="./" target="_blank" rel="noopener">Open TABS in a window of its own</a></p></div>`);
      return;
    }
    var query = new URLSearchParams(location.search);
    if (query.has('demo')) {
      // @relation(STO-0046, scope=line)
      var shifted = function (data) { return { files: TABS.demoDates.shift(data.files, new Date()) }; };
      // @relation(STO-0055, scope=line)
      var more = query.has('restricted') ? [{ key: 'example', name: 'Restricted example', storage: TABS.storage.demoStorage(shifted(TABS.exampleData.restricted), 'Restricted example') }] : [];
      await open(TABS.storage.demoStorage(shifted(TABS.exampleData)), 'demo', { demo: true, restricted: more });
      return;
    }
    var list = await FOLDERS.load();
    shell.remembered = list[0] || null;
    if (shell.remembered && TABS.storage.canPick && (await FOLDERS.permission(shell.remembered)) === 'granted') {
      await open(new TABS.storage.FolderStorage(shell.remembered.handle), 'folder:' + shell.remembered.key, { restricted: restrictedOf(shell.remembered) });
      return;
    }
    if (!TABS.storage.canPick) shell.remembered = null;
    showStart();
  })();
})();
