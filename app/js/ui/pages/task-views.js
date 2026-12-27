/*
 * What the task pages share (DOM free): how a task, its dates and its repetition are written, a row of a list, and the
 * action that completes or reopens a task, with Undo. Every value of the folder goes through html`` (escaped).
 */
// @relation(TSK-0006, scope=file)
// @relation(TSK-0011, scope=file)
// @relation(SEC-0004, scope=file)
// @relation(UI-0036, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../html.js') : root.TABS.html, node ? require('../../domain/days.js') : root.TABS.days,
    node ? require('../../domain/tasks/status.js') : root.TABS.taskStatus, node ? require('../../services/tasks.js') : root.TABS.services.tasks);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).taskViews = api;
})(typeof self !== 'undefined' ? self : globalThis, function (H, D, S, V) {
  'use strict';

  var html = H.html, attr = H.attr;

  var STATUS = { todo: 'To do', doing: 'Doing', waiting: 'Waiting', done: 'Done' };
  var PRIORITY = { none: 'No priority', low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
  var WEEKDAY = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
  var UNIT = { days: 'day', weeks: 'week', months: 'month', years: 'year' };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // "Today", "Tomorrow", "Yesterday", else "Fri 8 Jan 2027".
  // @relation(TSK-0006, scope=function)
  function dayText(day, today) {
    if (!day) return '';
    var n = D.between(today, day);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    return DAYS[D.weekday(day)] + ' ' + Number(day.slice(8)) + ' ' + MONTHS[D.month(day) - 1] + ' ' + D.year(day);
  }

  // A moment of the folder's time zone: "Fri 8 Jan 2027, 14:30".
  function momentText(m, at, now) {
    if (!at) return '';
    var p = D.parts(at, m.timeZone);
    return dayText(p.date, S.today(m, now)) + ', ' + p.time.slice(0, 5);
  }

  function repeatText(r, today) {
    if (!r) return '';
    var t = r.every === 1 ? 'Every ' + UNIT[r.unit] : 'Every ' + r.every + ' ' + UNIT[r.unit] + 's';
    if (r.weekdays.length) t += ' on ' + r.weekdays.map(function (d) { return WEEKDAY[d]; }).join(', ');
    if (r.day !== null) t += ' on day ' + r.day;
    if (r.from === 'done') t += ', counted from the day it is completed';
    if (r.until) t += ', until ' + dayText(r.until, today);
    return t;
  }

  // The name of a person as the lists show it; '' for none, "<id> (not found)" for one that does not exist.
  function personName(m, id) {
    if (!id) return '';
    var p = m.person.get(id);
    return p ? (p.name ? p.ref + ' - ' + p.name : p.ref) : id + ' (not found)';
  }
  function listName(m, id) { var l = id ? m.list.get(id) : null; return l ? l.name : id ? id + ' (not found)' : ''; }

  function dot(m, id) { var l = id ? m.list.get(id) : null; return l ? html`<span class="dot colour-${l.colour}" aria-hidden="true"></span>` : ''; }

  // The tick of a task: completes or reopens it. `prefix` keeps the ids of a list and its side panel apart, so that
  // the focus stays on the one pressed when the view is drawn again (UI-0026).
  function tick(ctx, t, prefix) {
    return html`<input type="checkbox" class="tick" id="${prefix + t.id}" data-action="toggle" data-id="${t.id}"${attr('checked', t.status === 'done')}${attr('disabled', !ctx.can.edit)} aria-label="${(t.status === 'done' ? 'Reopen ' : 'Complete ') + t.title}">`;
  }

  function dueCell(ctx, t) {
    var m = ctx.model, today = S.today(m, ctx.now);
    if (!t.due) return '';
    var state = S.dueState(m, t, ctx.now);
    return html`<span class="${state === 'overdue' ? 'late' : ''}">${dayText(t.due, today)}${t.due_time ? ' ' + t.due_time : ''}${t.repeat ? html` <span class="muted" title="${repeatText(t.repeat, today)}">↻</span>` : ''}</span>`;
  }

  function row(ctx, t) {
    var m = ctx.model, done = t.checklist.filter(function (x) { return x.done; }).length;
    return html`<tr${attr('class', t.status === 'done' ? 'is-done' : '')}>
  <td class="tick-cell">${tick(ctx, t, 'done-')}</td>
  <td class="row-link"><a data-detail href="${ctx.href('tasks:detail', { id: t.id })}">${t.title || '(no title)'}</a>
    ${t.priority !== 'none' ? html` <span class="badge priority-${t.priority}">${PRIORITY[t.priority]}</span>` : ''}${t.status === 'doing' || t.status === 'waiting' ? html` <span class="badge">${STATUS[t.status]}</span>` : ''}${t.archived ? html` <span class="badge archived">Archived</span>` : ''}
    ${t.checklist.length ? html` <span class="muted">${done}/${t.checklist.length}</span>` : ''}${t.tags.map(function (tag) { return html` <a class="tag" href="${ctx.href('tasks:list', {}, { tag: tag })}">#${tag}</a>`; })}</td>
  <td class="nowrap">${dot(m, t.list)}${listName(m, t.list)}</td>
  <td>${personName(m, t.assignee)}</td>
  <td class="nowrap">${dueCell(ctx, t)}</td>
</tr>`;
  }

  // A table of tasks, or `empty`.
  function table(ctx, tasks, empty) {
    if (!tasks.length) return html`<p class="muted">${empty}</p>`;
    return html`<table class="data tasks">
<thead><tr><th scope="col"><span class="sr">Done</span></th><th scope="col">Task</th><th scope="col">List</th><th scope="col">Assignee</th><th scope="col">Due</th></tr></thead>
<tbody>${tasks.map(function (t) { return row(ctx, t); })}</tbody>
</table>`;
  }

  // The confirmation of a completion: what comes next, and Undo.
  // @relation(UI-0033, scope=function)
  // @relation(REC-0003, scope=function)
  function completed(ctx, r) {
    var text = "Completed '" + r.task.title + "'.";
    if (r.next) {
      text += ' Next: ' + dayText(r.next.due, ctx.today()) + '.';
      if (r.next.skipped) text += ' ' + r.next.skipped + (r.next.skipped === 1 ? ' date was passed over.' : ' dates were passed over.');
    }
    ctx.done(text, null, 'success', r.undo ? { label: 'Undo', run: async function (c) {
      if (await c.run(function (repo) { return V.undo_complete(repo, c.actor, r.undo); })) c.done('Undone.');
    } } : undefined);
  }

  // Action "toggle": the tick of a task.
  async function toggle(ctx, el) {
    var id = el.getAttribute('data-id');
    if (el.checked) {
      var r = await ctx.run(function (repo) { return V.complete_task(repo, ctx.actor, id); });
      if (r) completed(ctx, r);
    } else {
      var t = await ctx.run(function (repo) { return V.reopen_task(repo, ctx.actor, id); });
      if (t) ctx.done("Reopened '" + t.title + "'.");
    }
  }

  return { STATUS: STATUS, PRIORITY: PRIORITY, WEEKDAY: WEEKDAY, dayText: dayText, momentText: momentText, repeatText: repeatText,
    personName: personName, listName: listName, dot: dot, tick: tick, table: table, completed: completed, toggle: toggle };
});
