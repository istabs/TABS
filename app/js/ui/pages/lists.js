/*
 * The lists of tasks and the tags: the table of lists (ordered by hand, up and down), the form of a list, and the tags
 * in use, each leading to its tasks (LST-0002: a tag has no record of its own).
 */
// @relation(LST-0001, scope=file)
// @relation(LST-0002, scope=file)
// @relation(LST-0003, scope=file)
// @relation(UI-0010, scope=file)
// @relation(SEC-0004, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../html.js') : root.TABS.html, node ? require('../forms.js') : root.TABS.forms,
    node ? require('../../domain/tasks/board.js') : root.TABS.taskBoard, node ? require('../../toml-io.js') : root.TABS.tomlIo,
    node ? require('../../domain/names.js') : root.TABS.names, node ? require('./shell-pages.js') : root.TABS.pages,
    node ? require('../../services/lists.js') : root.TABS.services.lists);
  if (node) module.exports = api;
  else {
    var pages = (root.TABS = root.TABS || {}).pages = root.TABS.pages || {};
    pages['lists:list'] = api.list;
    pages['lists:create'] = api.create;
    pages['lists:edit'] = api.edit;
  }
})(typeof self !== 'undefined' ? self : globalThis, function (H, F, B, IO, N, P, L) {
  'use strict';

  var html = H.html, attr = H.attr;
  var FIELDS = [
    { name: 'name', label: 'Name', max: 100, required: true },
    { name: 'colour', label: 'Colour', type: 'select', required: true, options: IO.COLOURS.map(function (c) { return { value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }; }) },
    { name: 'archived', label: 'Archived', type: 'checkbox', help: 'No longer offered for new tasks; its tasks keep it.' }
  ];

  function ordered(m) { return m.lists.slice().sort(B.compare); }

  function renderList(ctx) {
    var m = ctx.model, lists = ordered(m), edit = ctx.can.edit;
    var tags = Array.from(m.tags.values()).sort(function (a, b) { return N.compare_lower_icu(a.name, b.name); });
    return html`<div class="page-head"><h1>Lists</h1>${edit ? html`<a class="button" href="${ctx.href('lists:create')}">New list</a>` : ''}</div>
${lists.length ? html`<table class="data">
<thead><tr><th scope="col">List</th><th scope="col" class="num">Open tasks</th><th scope="col"><span class="sr">Actions</span></th></tr></thead>
<tbody>${lists.map(function (l, i) {
      var open = m.refs.tasksOfList.list(l.id).filter(function (id) { var t = m.task.get(id); return t.status !== 'done' && !t.archived; }).length;
      return html`<tr><td class="row-link"><span class="dot colour-${l.colour}" aria-hidden="true"></span><a href="${ctx.href('tasks:list', {}, { list: l.id })}">${l.name}</a>${l.archived ? html` <span class="badge archived">Archived</span>` : ''}</td>
<td class="num">${open}</td>
<td class="row-actions">${edit ? html`<button type="button" id="up-${l.id}" data-action="up" data-id="${l.id}"${attr('disabled', i === 0)} aria-label="Move ${l.name} up">↑</button>
<button type="button" id="down-${l.id}" data-action="down" data-id="${l.id}"${attr('disabled', i === lists.length - 1)} aria-label="Move ${l.name} down">↓</button>
<a href="${ctx.href('lists:edit', { id: l.id })}">Edit</a>` : ''}</td></tr>`;
    })}</tbody></table>` : html`<p class="muted">No lists yet.</p>`}
<h2>Tags</h2>
${tags.length ? html`<p>${H.join(tags.map(function (t) { return html`<a class="tag" href="${ctx.href('tasks:list', {}, { tag: t.name })}">#${t.name}</a> <span class="muted">${t.tasks.length}</span>`; }), ' · ')}</p>`
      : html`<p class="muted">No tags yet. A tag exists while a task has it.</p>`}`;
  }

  // Up: before the list above. Down: before the one after the next (last when there is none).
  async function shift(ctx, el, by) {
    var id = el.getAttribute('data-id'), ids = ordered(ctx.model).map(function (l) { return l.id; }), i = ids.indexOf(id);
    if (i < 0) return;
    var before = by < 0 ? ids[i - 1] : ids[i + 2];
    if (before === undefined && by < 0) return;
    if (await ctx.run(function (repo) { return L.move_list(repo, ctx.actor, id, before === undefined ? null : before); })) ctx.done();
  }

  function form(ctx, l) {
    var stored = l ? { name: l.name, colour: l.colour, archived: l.archived ? 'on' : false } : { name: '', colour: 'grey', archived: false };
    var values = ctx.fill('list', stored);
    ctx.seen('lists');
    return html`<p><a data-back href="${ctx.href('lists:list')}">‹ Back</a></p><h1>${l ? 'Edit ' + l.name : 'New list'}</h1>
${F.form({ name: 'list', fields: FIELDS, values: values, errors: ctx.errors('list') })}
${F.actions({ canDelete: !!l && ctx.can.admin, deleteMessage: 'Delete this list?' })}`;
  }

  async function save(ctx, values) {
    var id = ctx.route.params.id || null;
    var fields = { name: values.name, colour: values.colour, archived: !!values.archived };
    var saved = await ctx.run(function (repo) { return L.save_list(repo, ctx.actor, id, fields, ctx.seen('lists')); },
      { form: 'list', values: values, fields: F.names(FIELDS) });
    if (saved) ctx.done("Saved '" + saved.name + "'.", ctx.backTo(ctx.href('lists:list')));
  }

  async function remove(ctx) {
    var id = ctx.route.params.id, l = ctx.model.list.get(id), name = l ? l.name : '';
    if (await ctx.run(function (repo) { return L.delete_list(repo, ctx.actor, id, ctx.shown('lists')).then(function () { return true; }); })) ctx.done("Deleted '" + name + "'.", ctx.href('lists:list'));
  }

  var list = {
    title: function () { return 'Lists'; },
    render: renderList,
    actions: { up: function (ctx, el) { return shift(ctx, el, -1); }, down: function (ctx, el) { return shift(ctx, el, 1); } }
  };
  var create = {
    title: function (ctx) { return ctx.can.edit ? 'New list' : P.forbidden.title(ctx); },
    render: function (ctx) { return ctx.can.edit ? form(ctx, null) : P.forbidden.render(ctx); },
    forms: { list: save }
  };
  var edit = {
    title: function (ctx) { var l = ctx.model.list.get(ctx.route.params.id); return !ctx.can.edit ? P.forbidden.title(ctx) : l ? 'Edit ' + l.name : 'Not found'; },
    render: function (ctx) {
      if (!ctx.can.edit) return P.forbidden.render(ctx);
      var l = ctx.model.list.get(ctx.route.params.id);
      return l ? form(ctx, l) : P.notfound.render(ctx);
    },
    forms: { list: save, delete: remove }
  };

  return { FIELDS: FIELDS, list: list, create: create, edit: edit };
});
