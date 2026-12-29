/*
 * The views of the shell itself: a page that arrives in a later milestone, an address that is no page, a page the role may not open, and the problems of the data folder (STO-0014). Pure: render(ctx) gives
 * markup. From ContractMgr2's pages/shell-pages.js.
 */
// @relation(STO-0014, scope=file)
// @relation(STO-0034, scope=file)
// @relation(STO-0041, scope=file)
// @relation(UI-0019, scope=file)
// @relation(UI-0020, scope=file)
// @relation(STO-0050, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  // services/tasks.js is asked for when the page is drawn: it is loaded after this file
  var api = factory(node ? require('../html.js') : root.TABS.html, node ? require('../router.js') : root.TABS.router, node ? require('../who.js') : root.TABS.who,
    function () { return node ? require('../../services/tasks.js') : root.TABS.services.tasks; }, function () { return node ? require('../../model.js') : root.TABS.model; });
  if (node) module.exports = api;
  else {
    var pages = (root.TABS = root.TABS || {}).pages = root.TABS.pages || {};
    pages.placeholder = api.placeholder;
    pages.notfound = api.notfound;
    pages.problems = api.problems;
    pages.forbidden = api.forbidden;
  }
})(typeof self !== 'undefined' ? self : globalThis, function (H, R, W, tasks, model) {
  'use strict';

  var html = H.html;

  var TITLES = {
    today: 'Today', upcoming: 'Upcoming', overdue: 'Overdue', done: 'Done', 'tasks:list': 'Tasks', 'tasks:create': 'New task',
    'tasks:detail': 'Task', 'tasks:edit': 'Edit task', 'tasks:journal': 'Edit an entry of the journal', board: 'Board', calendar: 'Calendar', 'lists:list': 'Lists', 'lists:create': 'New list',
    'lists:edit': 'Edit list', 'people:list': 'People', 'people:create': 'New person', 'people:edit': 'Edit person', 'titles:list': 'Titles',
    'titles:create': 'New title', 'titles:edit': 'Edit title', alerts: 'Alerts', settings: 'Settings', problems: 'Problems of the data folder'
  };
  function titleOf(name) { return Object.prototype.hasOwnProperty.call(TITLES, name) ? TITLES[name] : 'TABS'; }

  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

  function later(ctx) {
    var r = R.routeOf(ctx.route.name);
    return html`<p class="muted placeholder">This page arrives in a later version${r ? ` (milestone ${r.milestone})` : ''}.</p>`;
  }
  var placeholder = {
    title: function (ctx) { return titleOf(ctx.route.name); },
    render: function (ctx) { return html`<div class="page-head"><h1>${titleOf(ctx.route.name)}</h1></div>
${later(ctx)}`; }
  };

  var notfound = {
    title: function () { return 'Not found'; },
    render: function () {
      return html`<h1>Not found</h1>
<p>No page of TABS has this address.</p>
<p><a href="#/">Today</a></p>`;
    }
  };

  // A page the role may not open, and what to do, since the role comes from "Who am I?" (STO-0007). When the role is not
  // the reason, the page says what is: a folder open for reading only, or settings.toml, whose roles can't be known
  // while it has a problem (STO-0041).
  // @relation(STO-0041, scope=function)
  // @relation(STO-0007, scope=function)
  var forbidden = {
    title: function () { return 'Not allowed'; },
    render: function (ctx, record) {
      // the role is enough, but the folder of this record can't be written
      // @relation(UI-0037, scope=line)
      if (record && ctx.can.edit && !ctx.canEdit(record)) return html`<h1>Not allowed</h1>
<p class="muted">The restricted folder this is kept in can only be read now, so it can't be changed. Settings says the state of each folder.</p>`;
      var why = ctx && ctx.model ? W.why(ctx.model, ctx.actor, ctx.readOnly) : 'role';
      return html`<h1>Not allowed</h1>
${why === 'read-only' ? html`<p class="muted">This browser can't write a folder, so the data folder is open for reading only and no page that changes a record opens. To edit, open the folder in Chrome or Edge.</p>`
    : why === 'settings' ? html`<p class="muted">The roles of this folder can't be known while settings.toml has a problem: ${W.settingsProblem(ctx.model)}. Until it is fixed, a person whose role it does not give reads only. Fix that file in a text editor (<a href="#/problems">the problems of the folder</a> list it); the page reads it again when its window gets the focus.</p>`
    : html`<p class="muted">Your role can't open this page. Choose yourself in "Who am I?"; if your role is not enough, an administrator gives roles in Settings.</p>`}`;
    }
  };

  // Errors first, then warnings; by file, in the order the model found them otherwise.
  function sorted(problems) {
    return problems.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) {
      var la = a.p.level === 'error' ? 0 : 1, lb = b.p.level === 'error' ? 0 : 1;
      return la - lb || (a.p.file < b.p.file ? -1 : a.p.file > b.p.file ? 1 : 0) || a.i - b.i;
    }).map(function (x) { return x.p; });
  }

  function counts(problems) {
    var errors = problems.filter(function (p) { return p.level === 'error'; }).length;
    return { errors: errors, warnings: problems.length - errors };
  }

  var FIELD = { title: 'Title', notes: 'Notes', status: 'Status', priority: 'Priority', assignee: 'Assignee', start: 'Start', due: 'Due',
    due_time: 'Due time', repeat: 'Repeats', tags: 'Tags', links: 'Links', checklist: 'Checklist', reminders: 'Reminders', archived: 'Archived' };
  var LONG = 300; // characters: a longer value scrolls in a box of its own (app.css), and where the two part is said
  function said(v) { return v === null || v === undefined || v === '' ? '—' : typeof v === 'string' ? v : JSON.stringify(v); }
  // One row: whole, whatever the length, for what is not shown is lost without a word.
  function differs(d) {
    var a = said(d.shown), b = said(d.other), long = a.length > LONG || b.length > LONG, i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    var cell = function (t) { return long ? html`<td><div class="long" tabindex="0">${t}</div></td>` : html`<td>${t}</td>`; };
    return html`<tr><th scope="row">${FIELD[d.field] || d.field}${long ? html` <span class="muted">The two part at character ${i + 1}.</span>` : ''}</th>${cell(a)}${cell(b)}</tr>`;
  }

  // Each task that is in two folders: what differs, and the button that removes the copy that is not shown.
  // @relation(STO-0050, scope=function)
  function copies(ctx) {
    var m = ctx.model;
    if (!m.twins || !m.twins.size) return '';
    var name = function (key) { return key ? 'the restricted folder “' + m.labels.get(key) + '”' : 'the data folder'; };
    var out = [];
    m.twins.forEach(function (list, id) {
      var t = m.task.get(id), own = (m.folderOf.task.get(id)) || '';
      list.forEach(function (x) {
        var c = t && tasks().compare_copy(m, id, x.folder);
        var is = function (key, states) { return key === '' || (ctx.folders || []).some(function (f) { return f.key === key && states.indexOf(f.state) >= 0; }); };
        var may = ctx.can.edit && is(x.folder, ['open']) && is(own, ['open', 'read-only']);
        out.push(html`<li><h3>${t ? t.title : id}</h3>
<p>Shown: the task in ${name(own)}. Another copy of it is in ${name(x.folder)}, <code>${x.path}</code>.</p>
${!c ? html`<p class="muted"><code>${t ? x.path : model().pathOf(m, 'task', id)}</code> is not understood: compare the two by hand.</p>`
    : !c.whole ? html`<p class="muted">Not all of <code>${x.path}</code> is understood, and what is not would be lost with it: compare the two by hand, or fix that file first.</p>`
    : html`${c.differs.length ? html`<table class="data copies"><thead><tr><th scope="col">Field</th><th scope="col">Shown, kept</th><th scope="col">In the other copy, to be removed</th></tr></thead>
<tbody>${c.differs.map(differs)}</tbody></table>` : html`<p class="muted">The two say the same.</p>`}
${may ? html`<p><button type="button" class="danger" data-action="remove-copy" data-id="${id}" data-folder="${x.folder}" data-print="${c.print}" data-confirm="${c.differs.length
    ? 'Remove the copy that differs? What only it says is lost. The task shown stays, and the journals of the two are joined.' : 'Remove the other copy? The task shown stays, and the journals of the two are joined.'}">Remove the other copy</button></p>` : ''}`}</li>`);
      });
    });
    return html`<h2>Tasks in two folders</h2><ul class="plain copies-list">${out}</ul>`;
  }

  var SHOWN = 500; // on one page: a folder of thousands of broken files must still open
  // @relation(STO-0014, scope=function)
  var problems = {
    title: function () { return titleOf('problems'); },
    render: function (ctx) {
      var list = sorted(ctx.model.problems), n = counts(list);
      return html`<p><a data-back href="#/">‹ Back</a></p>
<div class="page-head"><h1>Problems of the data folder</h1></div>
${copies(ctx)}
${list.length ? html`<p class="muted">${plural(n.errors, 'error', 'errors')}, ${plural(n.warnings, 'warning', 'warnings')}.
An <strong>error</strong> is something left out: the application does not write that file until it is fixed.
A <strong>warning</strong> is a rule the file breaks: the value is kept as written. Fix the files in a text editor; the page reads them again when its window gets the focus.</p>
<table class="data problems">
  <thead><tr><th scope="col">Level</th><th scope="col">File</th><th scope="col">Where</th><th scope="col">Problem</th></tr></thead>
  <tbody>
  ${list.slice(0, SHOWN).map(function (p) {
    return html`<tr class="problem-${p.level === 'error' ? 'error' : 'warning'}"><td>${p.level === 'error' ? 'Error' : 'Warning'}</td><td class="nowrap"><code>${p.file}</code></td><td><code>${p.where || ''}</code></td><td>${p.message}</td></tr>`;
  })}
  </tbody>
</table>
${list.length > SHOWN ? html`<p>and ${list.length - SHOWN} more, shown when these are fixed.</p>` : ''}` : html`<p class="muted">The data folder has no problems.</p>`}`;
    },
    actions: {
      'remove-copy': async function (ctx, el) {
        var id = el.getAttribute('data-id'), folder = el.getAttribute('data-folder'), agreed = el.getAttribute('data-print');
        var t = await ctx.run(function (repo, to, journal) { return tasks().remove_copy(repo, ctx.actor, id, folder, agreed, journal); });
        if (t) ctx.done("Removed the other copy of '" + t.title + "'.");
      }
    }
  };

  return { TITLES: TITLES, SHOWN: SHOWN, titleOf: titleOf, placeholder: placeholder, notfound: notfound,
    forbidden: forbidden, problems: problems, counts: counts, sorted: sorted };
});
