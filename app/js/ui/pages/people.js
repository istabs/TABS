/*
 * The People and Titles pages, from ContractMgr2's pages/people.js: their tables and forms. Without its grid that edits
 * cells; the column of records is the tasks assigned to the person.
 */
// @relation(PPL-0001, scope=file)
// @relation(PPL-0002, scope=file)
// @relation(STO-0040, scope=file)
// @relation(UI-0010, scope=file)
// @relation(SEC-0004, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../html.js') : root.TABS.html, node ? require('../forms.js') : root.TABS.forms,
    node ? require('../../domain/names.js') : root.TABS.names, node ? require('../../util.js') : root.TABS.util,
    node ? require('./shell-pages.js') : root.TABS.pages, node ? require('../../services/people.js') : root.TABS.services.people);
  if (node) module.exports = api;
  else {
    var pages = (root.TABS = root.TABS || {}).pages = root.TABS.pages || {};
    pages['people:list'] = api.people;
    pages['people:create'] = api.personNew;
    pages['people:edit'] = api.personEdit;
    pages['titles:list'] = api.titles;
    pages['titles:create'] = api.titleNew;
    pages['titles:edit'] = api.titleEdit;
  }
})(typeof self !== 'undefined' ? self : globalThis, function (H, F, N, U, P, L) {
  'use strict';

  var html = H.html;
  var PERSON_FIELDS = [
    { name: 'ref', label: 'Ref', max: 30, required: true },
    { name: 'name', label: 'Name', max: 200 },
    { name: 'title', label: 'Title', type: 'select', blank: '—' },
    { name: 'organisation', label: 'Organisation', max: 100 },
    { name: 'role', label: 'Role', max: 100 }
  ];
  var TITLE_FIELDS = [{ name: 'name', label: 'Name', max: 50, required: true }];

  var label = function (p) { return p.name ? p.ref + ' - ' + p.name : p.ref; };
  function sorted(list, key) { return list.slice().sort(function (a, b) { return N.compare_lower_icu(a[key], b[key]) || U.compareIds(a.id, b.id); }); }

  function renderPeople(ctx) {
    var m = ctx.model, edit = ctx.can.edit, people = sorted(m.people, 'ref');
    return html`<div class="page-head"><h1>People</h1><div class="actions-row"><a href="${ctx.href('titles:list')}">Titles</a>
  ${edit ? html`<a class="button" href="${ctx.href('people:create')}">New person</a>` : ''}</div></div>
${people.length ? html`<div class="scroll-x"><table class="data">
<thead><tr><th scope="col">Ref</th><th scope="col">Name</th><th scope="col">Title</th><th scope="col">Organisation</th><th scope="col">Role</th><th scope="col" class="num">Open tasks</th></tr></thead>
<tbody>${people.map(function (p) {
      var t = p.title ? m.title.get(p.title) : null;
      var open = m.refs.tasksOfPerson.list(p.id).filter(function (id) { var x = m.task.get(id); return x.status !== 'done' && !x.archived; }).length;
      return html`<tr>${edit ? html`<td class="row-link"><a href="${ctx.href('people:edit', { id: p.id })}">${p.ref}</a></td>` : html`<td>${p.ref}</td>`}
<td>${p.name}</td><td>${t ? t.name : ''}</td><td>${p.organisation}</td><td>${p.role}</td>
<td class="num"><a href="${ctx.href('tasks:list', {}, { assignee: p.id })}">${open}</a></td></tr>`;
    })}</tbody></table></div>` : html`<p class="muted">No people yet.</p>`}`;
  }

  function renderTitles(ctx) {
    var m = ctx.model, edit = ctx.can.edit, titles = sorted(m.titles, 'name');
    return html`<div class="page-head"><h1>Titles</h1><div class="actions-row"><a href="${ctx.href('people:list')}">People</a>
  ${edit ? html`<a class="button" href="${ctx.href('titles:create')}">New title</a>` : ''}</div></div>
${titles.length ? html`<table class="data"><thead><tr><th scope="col">Name</th><th scope="col" class="num">People</th></tr></thead>
<tbody>${titles.map(function (t) {
      return html`<tr>${edit ? html`<td class="row-link"><a href="${ctx.href('titles:edit', { id: t.id })}">${t.name}</a></td>` : html`<td>${t.name}</td>`}
<td class="num">${m.refs.peopleOfTitle.list(t.id).length}</td></tr>`;
    })}</tbody></table>` : html`<p class="muted">No titles yet.</p>`}`;
  }

  function personForm(ctx, p) {
    var m = ctx.model;
    var stored = p ? { ref: p.ref, name: p.name, title: p.title || '', organisation: p.organisation, role: p.role } : {};
    var fields = PERSON_FIELDS.map(function (f) {
      return f.name === 'title' ? Object.assign({}, f, { options: F.keepStored(sorted(m.titles, 'name').map(function (t) { return { value: t.id, label: t.name }; }), p && p.title) }) : f;
    });
    ctx.seen('people');
    return html`<p><a data-back href="${ctx.href('people:list')}">‹ Back</a></p><h1>${p ? 'Edit ' + label(p) : 'New person'}</h1>
${F.form({ name: 'person', fields: fields, values: ctx.fill('person', stored), errors: ctx.errors('person') })}
${F.actions({ canDelete: !!p && ctx.can.admin, deleteMessage: 'Delete this record?' })}`;
  }

  function titleForm(ctx, t) {
    ctx.seen('people');
    return html`<p><a data-back href="${ctx.href('titles:list')}">‹ Back</a></p><h1>${t ? 'Edit ' + t.name : 'New title'}</h1>
${F.form({ name: 'title', fields: TITLE_FIELDS, values: ctx.fill('title', t ? { name: t.name } : {}), errors: ctx.errors('title') })}
${F.actions({ canDelete: !!t && ctx.can.admin, deleteMessage: 'Delete this record?' })}`;
  }

  async function savePerson(ctx, values) {
    var id = ctx.route.params.id || null;
    var saved = await ctx.run(function (repo) { return L.save_person(repo, ctx.actor, id, values, ctx.seen('people')); },
      { form: 'person', values: values, fields: F.names(PERSON_FIELDS) });
    if (saved) ctx.done("Saved '" + label(saved) + "'.", ctx.backTo(ctx.href('people:list')));
  }
  async function saveTitle(ctx, values) {
    var id = ctx.route.params.id || null;
    var saved = await ctx.run(function (repo) { return L.save_title(repo, ctx.actor, id, values, ctx.seen('people')); },
      { form: 'title', values: values, fields: F.names(TITLE_FIELDS) });
    if (saved) ctx.done("Saved '" + saved.name + "'.", ctx.backTo(ctx.href('titles:list')));
  }
  async function removePerson(ctx) {
    var p = ctx.model.person.get(ctx.route.params.id), name = p ? label(p) : '';
    if (await ctx.run(function (repo) { return L.delete_person(repo, ctx.actor, ctx.route.params.id, ctx.shown('people')).then(function () { return true; }); })) ctx.done("Deleted '" + name + "'.", ctx.href('people:list'));
  }
  async function removeTitle(ctx) {
    var t = ctx.model.title.get(ctx.route.params.id), name = t ? t.name : '';
    if (await ctx.run(function (repo) { return L.delete_title(repo, ctx.actor, ctx.route.params.id, ctx.shown('people')).then(function () { return true; }); })) ctx.done("Deleted '" + name + "'.", ctx.href('titles:list'));
  }

  function newPage(title, draw, forms) {
    return { title: function (ctx) { return ctx.can.edit ? title : P.forbidden.title(ctx); },
      render: function (ctx) { return ctx.can.edit ? draw(ctx, null) : P.forbidden.render(ctx); }, forms: forms };
  }
  function editPage(kind, name, draw, forms) {
    return {
      title: function (ctx) { var r = ctx.model[kind].get(ctx.route.params.id); return !ctx.can.edit ? P.forbidden.title(ctx) : r ? 'Edit ' + name(r) : 'Not found'; },
      render: function (ctx) {
        if (!ctx.can.edit) return P.forbidden.render(ctx);
        var r = ctx.model[kind].get(ctx.route.params.id);
        return r ? draw(ctx, r) : P.notfound.render(ctx);
      },
      forms: forms
    };
  }

  return {
    PERSON_FIELDS: PERSON_FIELDS, TITLE_FIELDS: TITLE_FIELDS,
    people: { title: function () { return 'People'; }, render: renderPeople },
    personNew: newPage('New person', personForm, { person: savePerson }),
    personEdit: editPage('person', label, personForm, { person: savePerson, delete: removePerson }),
    titles: { title: function () { return 'Titles'; }, render: renderTitles },
    titleNew: newPage('New title', titleForm, { title: saveTitle }),
    titleEdit: editPage('title', function (t) { return t.name; }, titleForm, { title: saveTitle, delete: removeTitle })
  };
});
