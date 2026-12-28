/*
 * The Settings page, from ContractMgr2's pages/settings.js: the organisation and its time zone, what the folder says
 * about reminders, the role of each person, and the data folder. An administrator changes them; others read.
 */
// @relation(STO-0007, scope=file)
// @relation(STO-0016, scope=file)
// @relation(STO-0032, scope=file)
// @relation(STO-0041, scope=file)
// @relation(ALR-0006, scope=file)
// @relation(SEC-0004, scope=file)
// @relation(STO-0053, scope=file)
// @relation(UI-0038, scope=file)
// @relation(UI-0040, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../html.js') : root.TABS.html, node ? require('../forms.js') : root.TABS.forms,
    node ? require('../who.js') : root.TABS.who, node ? require('../../toml-io.js') : root.TABS.tomlIo,
    node ? require('../../domain/names.js') : root.TABS.names, node ? require('../../services/settings.js') : root.TABS.services.settings,
    node ? require('../../services/lists.js') : root.TABS.services.lists);
  if (node) module.exports = api;
  else ((root.TABS = root.TABS || {}).pages = root.TABS.pages || {}).settings = api;
})(typeof self !== 'undefined' ? self : globalThis, function (H, F, W, IO, N, S, L) {
  'use strict';

  var html = H.html, attr = H.attr;
  var ORG_FIELDS = [
    { name: 'organisation', label: 'Organisation', max: 200, help: 'Its name, shown at the top of every page.' },
    { name: 'time_zone', label: 'Time zone', max: 64, help: 'Where "today" is decided and times are shown; empty means ' + IO.DEFAULT_TIME_ZONE + '.' }
  ];
  var DEFAULT_FIELDS = [
    { name: 'remind_at', label: 'Due at', type: 'time', help: 'When a task with a due day and no time counts as due; empty means 09:00.' },
    { name: 'remind_before', label: 'Remind before', type: 'number', min: 0, maxValue: 525600, help: 'Minutes before, for a task with no reminder of its own; empty means none.' }
  ];
  var ROLE_CHOICES = W.ROLES.map(function (r) { return { value: r, label: W.LABELS[r] }; });

  function modeText(ctx) {
    if (ctx.demo) return 'a demonstration with the example data, in memory: nothing is saved';
    if (ctx.readOnly) return 'for reading only: this browser cannot write a folder';
    return 'for reading and writing';
  }

  function roleRows(ctx, people, values) {
    var m = ctx.model, errors = ctx.errors('roles');
    return people.map(function (p) {
      var name = 'role_' + p.id, errs = errors[name] || [], value = values[name] || '';
      return html`<tr${attr('class', errs.length ? 'has-error' : '')}><td><label for="id_${name}">${p.label}</label></td><td>${ctx.can.admin
        ? html`<select name="${name}" id="id_${name}"><option value=""${attr('selected', value === '')}>No role</option>${ROLE_CHOICES.map(function (c) {
          return html`<option value="${c.value}"${attr('selected', value === c.value)}>${c.label}</option>`;
        })}</select>${errs.map(function (e) { return html`<span class="field-error">${e}</span>`; })}`
        : html`${m.settings.roles[p.id] ? W.label(m.settings.roles[p.id]) : W.hasRoles(m) ? 'No role' : 'Administrator (no roles given)'}`}</td></tr>`;
    });
  }

  // The restricted folders attached on this device, whatever the role: attaching one changes nothing in the data folder.
  // The shell does what the buttons ask (main.js).
  // @relation(STO-0053, scope=function)
  // @relation(UI-0038, scope=function)
  var STATES = { open: 'open', 'read-only': 'can only be read', unavailable: 'unavailable' };
  function folderRows(ctx) {
    var list = ctx.folders || [];
    if (!list.length && !ctx.canAttach) return '';
    return html`<h2>Restricted folders</h2>
<p class="muted">A restricted folder keeps lists and tasks that only some people can open: it is a folder of its own, shared with those people only.
Attached here, its tasks show together with the others, on this device only. Nothing in the data folder says that it exists.</p>
${list.length ? html`<table class="data folders"><thead><tr><th scope="col">Folder</th><th scope="col">State</th><th scope="col" aria-label="Actions"></th></tr></thead>
<tbody>${list.map(function (f) {
      return html`<tr><td>${f.label}</td><td>${STATES[f.state]}</td><td>${f.state === 'open' ? '' : html`<button type="button" data-action="retry-folder" data-key="${f.key}" aria-label="Try the folder ${f.label} again">Try again</button> `}<button type="button" data-action="detach-folder" data-key="${f.key}" aria-label="Detach the folder ${f.label}">Detach…</button></td></tr>`;
    })}</tbody></table>` : ''}
${ctx.canAttach ? html`<p><button type="button" id="attach-folder" data-action="attach-folder">Attach a restricted folder…</button></p>` : ''}`;
  }

  function render(ctx) {
    var m = ctx.model, admin = ctx.can.admin, people = W.options(m, N.compare_lower_icu), n = m.problems.length;
    var org = { organisation: m.settings.organisation, time_zone: m.settings.time_zone };
    var defaults = { remind_at: m.remind_at_given || '', remind_before: m.defaults.remind_before === null || m.defaults.remind_before === undefined ? '' : m.defaults.remind_before };
    var roles = {};
    people.forEach(function (p) { roles['role_' + p.id] = m.settings.roles[p.id] || ''; });
    ctx.seen('settings');
    ctx.seen('lists');
    var table = html`<table class="data roles"><thead><tr><th scope="col">Person</th><th scope="col">Role</th></tr></thead>
<tbody>${roleRows(ctx, people, ctx.fill('roles', roles))}</tbody></table>`;
    return html`<div class="page-head"><h1>Settings</h1></div>
<ul class="settings-list">
  <li><a href="${ctx.href('lists:list')}">Lists and tags</a></li>
  <li><a href="${ctx.href('people:list')}">People</a> <span class="muted">· who tasks can be given to</span></li>
  <li><a href="${ctx.href('titles:list')}">Titles</a> <span class="muted">· the titles a person can hold</span></li>
  <li><a href="${ctx.href('alerts')}">Alerts</a> <span class="muted">· reminders on this device, and the calendar file</span></li>
</ul>
<h2>Organisation</h2>
${admin ? html`${F.form({ name: 'organisation', id: 'organisation-form', fields: ORG_FIELDS, values: ctx.fill('organisation', org), errors: ctx.errors('organisation') })}
<p class="form-actions"><button type="submit" form="organisation-form">Save</button></p>` : html`<dl class="facts">
  <dt>Organisation</dt><dd>${m.settings.organisation || '—'}</dd><dt>Time zone</dt><dd>${m.timeZone}</dd></dl>`}
<h2>Reminders</h2>
${admin ? html`${F.form({ name: 'defaults', id: 'defaults-form', fields: DEFAULT_FIELDS, values: ctx.fill('defaults', defaults), errors: ctx.errors('defaults') })}
<p class="form-actions"><button type="submit" form="defaults-form">Save</button></p>` : html`<dl class="facts">
  <dt>Due at</dt><dd>${m.defaults.remind_at}</dd><dt>Remind before</dt><dd>${defaults.remind_before === '' ? 'no default' : defaults.remind_before + ' minutes'}</dd></dl>`}
<h2>Roles</h2>
<p class="muted">The role of each person decides which controls the page shows to whoever chooses that person in "Who am I?":
an <strong>administrator</strong> does everything, an <strong>editor</strong> adds and changes tasks, a <strong>viewer</strong> reads.
${W.hasRoles(m) ? 'A person without a role reads, like a viewer.' : html`<strong>No one has a role yet, so everyone is an administrator</strong> until roles are given.`}
This is not access control: whoever can write the data folder can change anything in it.</p>
${W.settingsProblem(m) ? html`<p class="msg error">settings.toml has a problem: ${W.settingsProblem(m)}. The roles it gives can't all be known, so a person without a role reads only, and nobody can change the roles here until the file is fixed in a text editor (<a href="#/problems">the problems of the folder</a> list it).</p>` : ''}
${!people.length ? html`<p class="muted">There are no people yet: add them under People, then give them roles here.</p>`
      : admin ? html`<form method="post" class="stack" id="roles-form" data-form="roles">${table}<p class="form-actions"><button type="submit">Save roles</button></p></form>` : table}
<h2>Data folder</h2>
<dl class="facts">
  <dt>Folder</dt><dd>${ctx.folderName}</dd>
  <dt>Open</dt><dd>${modeText(ctx)}</dd>
  <dt>Problems</dt><dd>${n ? html`<a href="#/problems">${n} ${n === 1 ? 'problem' : 'problems'}</a>` : 'none'}</dd>
  <dt>Version</dt><dd>TABS ${ctx.version}</dd>
  <dt>Licence</dt><dd>© 2026 ABS · <a href="${licenceAt()}" target="_blank" rel="noopener noreferrer">EUPL-1.2</a> · <a href="https://github.com/istabs/TABS" target="_blank" rel="noopener noreferrer">Source</a></dd>
</dl>
<p><button type="button" data-action="close-folder">${ctx.demo ? 'Leave the demonstration' : 'Close this folder'}</button></p>
${folderRows(ctx)}`;
  }

  // Opened as a file of the computer the licence is LICENSE; served or published, LICENSE.txt (serve.js, pages.yml).
  // @relation(UI-0040, scope=function)
  function licenceAt() {
    var at = globalThis.location;
    return at && at.protocol === 'file:' ? 'LICENSE' : 'LICENSE.txt';
  }

  // Only the people whose role changed, as the service takes them.
  function changedRoles(m, values) {
    var out = {};
    Object.keys(values).forEach(function (k) {
      if (k.indexOf('role_') !== 0) return;
      var id = k.slice(5), now = Object.prototype.hasOwnProperty.call(m.settings.roles, id) ? m.settings.roles[id] : '';
      if (values[k] !== now) out[id] = values[k];
    });
    return out;
  }

  return {
    title: function () { return 'Settings'; },
    render: render,
    changedRoles: changedRoles,
    forms: {
      organisation: async function (ctx, values) {
        if (await ctx.run(function (repo) { return S.save_settings(repo, ctx.actor, values, ctx.seen('settings')); },
          { form: 'organisation', values: values, fields: F.names(ORG_FIELDS) })) ctx.done('Saved the settings.');
      },
      defaults: async function (ctx, values) {
        if (await ctx.run(function (repo) { return L.save_defaults(repo, ctx.actor, values, ctx.seen('lists')); },
          { form: 'defaults', values: values, fields: F.names(DEFAULT_FIELDS) })) ctx.done('Saved the reminders.');
      },
      roles: async function (ctx, values) {
        var changes = changedRoles(ctx.model, values);
        if (!Object.keys(changes).length) { ctx.done('Nothing to change.', null, 'info'); return; }
        if (await ctx.run(function (repo) { return S.set_roles(repo, ctx.actor, changes, ctx.seen('settings')); },
          { form: 'roles', values: values, fields: Object.keys(values) })) ctx.done('Saved the roles.');
      }
    }
  };
});
