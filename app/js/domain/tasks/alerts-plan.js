/*
 * The one place that decides which alerts exist and which are shown now. Pure: it shows nothing and keeps nothing.
 *
 *   plan(m, opts)              every alert of the folder for this person and device, in order: [{key, task, title, at,
 *                              due, due_time, due_at}], plain data that the page can hand to its worker
 *   check(alerts, state, now)  {show, passed, next}: what to show now, what to count as shown without showing it, and
 *                              the moment of the next one (null when there is none)
 *   shown, snooze, prune       the state after an alert is shown, put off, or no longer needed
 *   counts(m, opts)            {overdue, today}, for the badge
 *
 * opts: {now, person, whose, before}. `person` is the one of "Who am I?" or null; `whose` as status.concerns; `before`
 * replaces the folder's remind_before on this device (null: none; absent: the folder's).
 * state: {since, shown: {key: moment}, snoozed: {key: moment}}, kept by the device, never in the folder. `since` is
 * when this device began to alert: what came before is not shown, or a first visit would show years of reminders.
 * Moments are texts in UTC to the second, so they compare as texts.
 */
// @relation(ALR-0003, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../../util.js') : root.TABS.util, node ? require('./status.js') : root.TABS.taskStatus);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).alertsPlan = api;
})(typeof self !== 'undefined' ? self : globalThis, function (U, S) {
  'use strict';

  var KEEP_DAYS = 30; // how long the device remembers an alert that no longer exists

  // The reminders that apply to a task: [{before} or {at}]. Its own that mean something (one with both is a moment,
  // one with neither nothing, minutes before a due date there is not nothing); when it has none, the default.
  // @relation(ALR-0001, scope=function)
  // @relation(ALR-0002, scope=function)
  function remindersOf(m, t, before) {
    var own = t.reminders.filter(function (x) { return x.at || (x.before !== null && t.due); })
      .map(function (x) { return x.at ? { at: x.at } : { before: x.before }; });
    if (own.length || !t.due) return own;
    if (before === undefined) before = m.defaults.remind_before;
    return before === null ? [] : [{ before: before }];
  }

  // An alert is known by its task and its moment: two reminders of a task at the same moment are one, and a task whose
  // date changes has new ones, shown again. A moment before the task was created would remind of nothing new.
  // @relation(ALR-0003, scope=function)
  function plan(m, opts) {
    var out = new Map();
    m.tasks.forEach(function (t) {
      if (!S.isOpen(t) || !S.concerns(m, t, opts.person, opts.whose)) return;
      remindersOf(m, t, opts.before).forEach(function (x) {
        var at = x.at || S.momentBefore(m, t.due, t.due_time || m.defaults.remind_at, x.before);
        if (!at || (t.created_at && at < t.created_at)) return;
        var key = t.id + '@' + at;
        out.set(key, { key: key, task: t.id, title: t.title, at: at, due: t.due, due_time: t.due_time, due_at: S.dueMoment(m, t) });
      });
    });
    return Array.from(out.values()).sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : U.compareIds(a.task, b.task); });
  }

  // An alert is shown once, when its moment comes or as soon after it as the application runs; put off, once more at the
  // moment it was put off to. Of several of one task that passed meanwhile only the last is shown.
  // @relation(ALR-0004, scope=function)
  function check(alerts, state, now) {
    now = U.instantOf(new Date(now));
    var waiting = new Map(), last = new Map(), out = { show: [], passed: [], next: null };
    alerts.forEach(function (a) {
      var snoozed = state.snoozed[a.key], at = snoozed || a.at, shown = state.shown[a.key];
      if (!snoozed && state.since && a.at < state.since) return;
      if (at > now) {
        if (!out.next || at < out.next) out.next = at;
        return;
      }
      if (shown && shown >= at) {
        if (!(last.get(a.task) >= at)) last.set(a.task, at);
        return;
      }
      if (!waiting.has(a.task)) waiting.set(a.task, []);
      waiting.get(a.task).push({ at: at, alert: a });
    });
    var show = [];
    waiting.forEach(function (list, task) {
      list.sort(function (x, y) { return x.at < y.at ? -1 : x.at > y.at ? 1 : 0; });
      var latest = list[list.length - 1];
      list.forEach(function (x) {
        if (x === latest && !(last.get(task) >= x.at)) show.push(x);
        else out.passed.push(x.alert.key);
      });
    });
    out.show = show.sort(function (x, y) { return x.at < y.at ? -1 : x.at > y.at ? 1 : U.compareIds(x.alert.task, y.alert.task); }).map(function (x) { return x.alert; });
    return out;
  }

  function newState(now) { return { since: U.instantOf(new Date(now)), shown: {}, snoozed: {} }; }

  // The state once the alerts `keys` are shown (or passed over) at the moment `now`.
  // @relation(ALR-0004, scope=function)
  function shown(state, keys, now) {
    var out = { since: state.since, shown: Object.assign({}, state.shown), snoozed: Object.assign({}, state.snoozed) };
    keys.forEach(function (k) { out.shown[k] = U.instantOf(new Date(now)); });
    return out;
  }
  // The state once the alert `key` is put off to the moment `until`.
  // @relation(ALR-0004, scope=function)
  function snooze(state, key, until) {
    var at = U.instantOf(until);
    if (!at) throw new Error('Not a moment: ' + until);
    var out = shown(state, [], until);
    out.snoozed[key] = at;
    return out;
  }
  // The state without what is no longer needed. An alert can be missing for a while (a file being synchronised), so it
  // is forgotten only 30 days after it was shown or put off to; one that still exists is never forgotten.
  // @relation(ALR-0004, scope=function)
  function prune(state, alerts, now) {
    var there = new Set(alerts.map(function (a) { return a.key; }));
    var limit = U.instantOf(new Date(new Date(now).getTime() - KEEP_DAYS * 86400000));
    var kept = function (map) {
      var out = {};
      Object.keys(map).forEach(function (k) { if (there.has(k) || map[k] >= limit) out[k] = map[k]; });
      return out;
    };
    return { since: state.since, shown: kept(state.shown), snoozed: kept(state.snoozed) };
  }

  // @relation(ALR-0003, scope=function)
  function counts(m, opts) {
    var out = { overdue: 0, today: 0 };
    m.tasks.forEach(function (t) {
      var s = S.concerns(m, t, opts.person, opts.whose) ? S.dueState(m, t, opts.now) : null;
      if (s === 'overdue' || s === 'today') out[s]++;
    });
    return out;
  }

  return { plan: plan, check: check, newState: newState, shown: shown, snooze: snooze, prune: prune, counts: counts, remindersOf: remindersOf };
});
