/*
 * Today, Upcoming, Overdue, Done and the list of all tasks with its filters, each with the box that adds a task in one
 * line and the choice of opening a task as a page or in a side panel (UI-0005). Pure but for the actions.
 */
// @relation(TSK-0007, scope=file)
// @relation(TSK-0008, scope=file)
// @relation(TSK-0009, scope=file)
// @relation(UI-0005, scope=file)
// @relation(UI-0031, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../html.js') : root.TABS.html, node ? require('../router.js') : root.TABS.router,
    node ? require('../detail-panel.js') : root.TABS.detailPanel, node ? require('../table.js') : root.TABS.table,
    node ? require('./task-views.js') : root.TABS.taskViews, node ? require('../../domain/tasks/filters.js') : root.TABS.taskFilters,
    node ? require('../../domain/tasks/status.js') : root.TABS.taskStatus, node ? require('../../toml-io.js') : root.TABS.tomlIo,
    node ? require('../../domain/names.js') : root.TABS.names, node ? require('../../services/tasks.js') : root.TABS.services.tasks,
    node ? require('../../domain/tasks/board.js') : root.TABS.taskBoard);
  if (node) module.exports = api;
  else {
    var pages = (root.TABS = root.TABS || {}).pages = root.TABS.pages || {};
    pages.today = api.today;
    pages.upcoming = api.upcoming;
    pages.overdue = api.overdue;
    pages.done = api.done;
    pages['tasks:list'] = api.list;
  }
})(typeof self !== 'undefined' ? self : globalThis, function (H, R, DP, T, TV, F, S, IO, N, V, B) {
  'use strict';

  var html = H.html, attr = H.attr;
  var SORTS = [['due', 'Due date'], ['priority', 'Priority'], ['title', 'Title'], ['created', 'Created'], ['position', 'Board order'], ['done', 'Completed']];
  var GROUPS = [['', 'No groups'], ['due', 'Due date'], ['list', 'List'], ['assignee', 'Assignee'], ['priority', 'Priority'], ['status', 'Status']];

  // @relation(TSK-0009, scope=function)
  function quickAdd(ctx) {
    if (!ctx.can.edit) return '';
    return html`<form class="filters" data-form="quick" data-keep>
  <input type="text" name="line" id="quick" maxlength="600" placeholder="Add a task: Call the supplier !high #legal ^work due:tomorrow 14:00" aria-label="Add a task in one line">
  <button type="submit">Add</button>
  <a href="${ctx.href('tasks:create')}">New task…</a>
</form>`;
  }

  async function addQuick(ctx, values, form) {
    if (!String(values.line || '').trim()) return;
    var r = await ctx.run(function (repo) { return V.quick_add(repo, ctx.actor, values.line); });
    if (!r) return; // the line stays in the box
    form.reset();
    var unknown = r.unknown.map(function (u) { return "'" + u.text + "' " + u.why; });
    ctx.done("Added '" + r.task.title + "'." + (unknown.length ? ' Kept in the title: ' + unknown.join('; ') + '.' : ''), null, unknown.length ? 'warning' : 'success');
  }

  function frame(ctx, title, body, extra) {
    return html`<div class="page-head"><h1>${title}</h1><div class="actions-row">${extra || ''}${DP.switchHtml()}</div></div>
${quickAdd(ctx)}
${DP.layout(body)}`;
  }

  // Today, Upcoming and Overdue show the tasks of the person chosen and of nobody, as the menubar counts them
  // (UI-0031); "everyone's" by the address.
  function whoseLink(ctx) {
    if (!ctx.actor.person) return '';
    var all = R.get(ctx.route.query, 'whose') === 'all';
    return html`<a href="${ctx.withQuery({ whose: all ? null : 'all' })}">${all ? 'Show only mine' : "Show everyone's"}</a>`;
  }
  function concerned(ctx, tasks) {
    var whose = R.get(ctx.route.query, 'whose') === 'all' ? 'all' : 'mine';
    return tasks.filter(function (t) { return S.concerns(ctx.model, t, ctx.actor.person, whose); });
  }

  function groups(ctx, tasks, by, empty) {
    if (!tasks.length) return html`<p class="muted">${empty}</p>`;
    var today = S.today(ctx.model, ctx.now);
    return F.group(ctx.model, tasks, by, ctx.now).map(function (g) {
      var name = !g.name ? 'No ' + (by === 'due' ? 'date' : by) : by === 'due' ? (g.key === 'overdue' ? 'Overdue' : TV.dayText(g.key, today))
        : by === 'priority' ? TV.PRIORITY[g.key] : by === 'status' ? TV.STATUS[g.key] : g.name;
      return html`<h2>${name} <span class="badge">${g.tasks.length}</span></h2>${TV.table(ctx, g.tasks, '')}`;
    });
  }

  function view(title, viewName, by, empty) {
    return {
      title: function () { return title; },
      render: function (ctx) {
        var tasks = concerned(ctx, F.filter(ctx.model, { view: viewName, now: ctx.now }));
        tasks = F.sort(tasks, 'due');
        return frame(ctx, title, groups(ctx, tasks, by, empty), whoseLink(ctx));
      },
      actions: { toggle: TV.toggle },
      forms: { quick: addQuick }
    };
  }

  var today = view('Today', 'today', 'due', 'Nothing is overdue or due today.');
  var upcoming = view('Upcoming', 'upcoming', 'due', 'Nothing is due after today.');
  var overdue = view('Overdue', 'overdue', 'due', 'Nothing is overdue.');

  // Every task done, the last completed first, in pages.
  var done = {
    title: function () { return 'Done'; },
    render: function (ctx) {
      var tasks = F.sort(F.filter(ctx.model, { view: 'done', now: ctx.now }), 'done');
      var paged = T.paginate(tasks, R.get(ctx.route.query, 'page'));
      return frame(ctx, 'Done', html`${TV.table(ctx, paged.rows, 'No task is done yet.')}${T.pager(ctx.route, paged)}`);
    },
    actions: { toggle: TV.toggle },
    forms: { quick: addQuick }
  };

  function option(value, label, chosen) { return html`<option value="${value}"${attr('selected', value === chosen)}>${label}</option>`; }
  function select(name, label, chosen, options) {
    return html`<select name="${name}" aria-label="${label}">${options.map(function (o) { return option(o[0], o[1], chosen); })}</select>`;
  }

  // The filters of the list, all in the address so that they can be kept (UI-0019).
  // @relation(TSK-0007, scope=function)
  function filters(ctx, q) {
    var m = ctx.model;
    var lists = m.lists.slice().sort(B.compare).map(function (l) { return [l.id, l.name]; });
    var people = m.people.slice().sort(function (a, b) { return N.compare_lower_icu(a.ref, b.ref); }).map(function (p) { return [p.id, TV.personName(m, p.id)]; });
    var tags = Array.from(m.tags.values()).map(function (x) { return x.name; }).sort(N.compare_lower_icu).map(function (t) { return [t, '#' + t]; });
    return html`<form class="filters" data-form="table-filter" role="search">
  <input type="search" name="q" value="${q.q}" placeholder="Search" aria-label="Search">
  ${select('list', 'List', q.list, [['', 'Every list'], ['none', 'No list']].concat(lists))}
  ${select('assignee', 'Assignee', q.assignee, [['', 'Anyone'], ['none', 'Nobody']].concat(people))}
  ${tags.length || q.tag ? select('tag', 'Tag', q.tag, [['', 'Any tag']].concat(tags)) : ''}
  ${select('priority', 'Priority', q.priority, [['', 'Any priority']].concat(IO.PRIORITIES.map(function (p) { return [p, TV.PRIORITY[p]]; })))}
  ${select('status', 'Status', q.status, [['', 'Any status']].concat(IO.STATUSES.map(function (s) { return [s, TV.STATUS[s]]; })))}
  ${select('sort', 'Sort by', q.sort || 'due', SORTS)}
  <label><input type="checkbox" name="down"${attr('checked', q.down)}> Reverse</label>
  ${select('group', 'Group by', q.group, GROUPS)}
  <label><input type="checkbox" name="archived"${attr('checked', q.archived)}> Archived</label>
  <button type="submit">Filter</button>
  <a href="${ctx.href('tasks:list')}">Clear</a>
</form>`;
  }

  function queryOf(route) {
    var g = function (k) { return R.get(route.query, k); };
    return { q: g('q'), list: g('list'), assignee: g('assignee'), tag: g('tag'), priority: g('priority'), status: g('status'), link: g('link'),
      sort: F.SORTS.indexOf(g('sort')) >= 0 ? g('sort') : '', down: !!g('down'), group: GROUPS.some(function (x) { return x[0] && x[0] === g('group'); }) ? g('group') : '',
      archived: !!g('archived'), page: g('page') };
  }

  var list = {
    title: function () { return 'Tasks'; },
    render: function (ctx) {
      var q = queryOf(ctx.route);
      var tasks = F.sort(F.filter(ctx.model, { now: ctx.now, q: q.q, list: q.list, assignee: q.assignee, tag: q.tag, priority: q.priority,
        status: q.status, link: q.link, archived: q.archived }), q.sort || 'due', q.down);
      var empty = ctx.model.tasks.length ? 'No task matches.' : 'No tasks yet.';
      var paged = T.paginate(tasks, q.page);
      var body = q.group ? groups(ctx, paged.rows, q.group, empty) : TV.table(ctx, paged.rows, empty);
      return frame(ctx, 'Tasks', html`${filters(ctx, q)}
<p class="muted">${tasks.length === 1 ? '1 task' : tasks.length + ' tasks'}${q.link ? ' linked to ' + q.link : ''}</p>${body}${T.pager(ctx.route, paged)}`,
        html`<a href="${ctx.href('done')}">Done</a> <a href="${ctx.href('lists:list')}">Lists and tags</a>`);
    },
    actions: { toggle: TV.toggle },
    forms: { quick: addQuick }
  };

  return { today: today, upcoming: upcoming, overdue: overdue, done: done, list: list, queryOf: queryOf, addQuick: addQuick };
});
