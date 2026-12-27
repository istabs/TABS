/*
 * What a device keeps about alerts, and the system notification of one. Loaded by the page and by the service worker,
 * so that both decide alike (domain/tasks/alerts-plan.js) and neither shows what the other showed. No DOM.
 *
 * Kept by the browser (idb.js), never in the data folder:
 *   alerts:<folder>   {whose, before, state} of each folder: this device's choices, and what was shown and put off
 *   alerts            {folder, alerts}: the alerts not shown yet of the folder last open, for the worker while no page is
 *                     open. Titles, days and moments; nothing else of the folder
 */
// @relation(ALR-0004, scope=file)
// @relation(ALR-0008, scope=file)
// @relation(SEC-0006, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./domain/tasks/alerts-plan.js') : root.TABS.alertsPlan);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).alertsDevice = api;
})(typeof self !== 'undefined' ? self : globalThis, function (P) {
  'use strict';

  var SNAPSHOT = 'alerts', SYNC = 'tabs-alerts';
  var WHOSE = ['mine', 'assigned', 'all'], MOST = 525600;
  var SNOOZE = 10; // minutes, the button of a notification
  var MANY = 3;    // more than these at once are one notification: after a holiday nobody closes forty

  function keyOf(folder) { return 'alerts:' + folder; }

  // What is kept of a folder, whatever was found there: {whose, before (absent: as the folder says), state}.
  function record(kept, now) {
    var has = kept !== null && typeof kept === 'object', r = { whose: has && WHOSE.indexOf(kept.whose) >= 0 ? kept.whose : 'mine' };
    if (has && (kept.before === null || (Number.isInteger(kept.before) && kept.before >= 0 && kept.before <= MOST))) r.before = kept.before;
    r.state = P.newState(now);
    if (has && kept.state && typeof kept.state.since === 'string') {
      Object.keys(r.state).forEach(function (k) { if (typeof kept.state[k] === typeof r.state[k] && kept.state[k]) r.state[k] = kept.state[k]; });
    }
    return r;
  }

  // Change what is kept of a folder: fn(record) gives the new one. Returns it.
  async function change(store, folder, now, fn) {
    var out;
    await store.update(keyOf(folder), function (kept) {
      out = fn(record(kept, now));
      return JSON.stringify(out) === JSON.stringify(kept) ? undefined : out;
    });
    return out;
  }

  // What to show now, counted as shown in the same step: {show, next, record}. opts.can: something can be shown now
  // (else nothing is counted, and it is shown later); opts.all: every alert of the folder, to forget what is no longer
  // needed (absent in the worker, which does not know them).
  // @relation(ALR-0004, scope=function)
  async function claim(store, folder, alerts, now, opts) {
    var out = {};
    out.record = await change(store, folder, now, function (r) {
      var c = P.check(alerts, r.state, now), keys = c.show.map(function (a) { return a.key; }).concat(c.passed);
      out.show = opts.can ? c.show : [];
      out.next = c.next;
      if (opts.can && keys.length) r.state = P.shown(r.state, keys, now);
      if (opts.all) r.state = P.prune(r.state, opts.all, now);
      return r;
    });
    return out;
  }

  // The record once what the task reminded of is put off, to be reminded again at `until`: for change().
  // @relation(ALR-0007, scope=function)
  function putOff(r, key, until, now) {
    r.state = P.snooze(P.dismiss(r.state, key.slice(0, key.indexOf('@')), now), key, until);
    return r;
  }

  // The alerts not shown yet, the first 1 000: what the worker needs.
  // @relation(SEC-0006, scope=function)
  function snapshot(folder, alerts, state) {
    return { folder: folder, alerts: alerts.filter(function (a) {
      var at = P.momentOf(a, state);
      return at && !(state.shown[a.key] >= at) && !(state.dismissed[a.task] >= at);
    }).slice(0, 1000) };
  }

  // The notifications for the alerts `list`: [[title, options]]. One for each, or one for all when they are many. The
  // tag makes a second notification of the same alert take the place of the first.
  // @relation(ALR-0008, scope=function)
  function notices(list, folder, demo) {
    var icon = 'assets/icons/icon-192.png';
    if (list.length > MANY) {
      return [[list.length + ' reminders', { body: list.slice(0, 3).map(titleOf).join('\n') + '\n…', tag: 'tabs:' + folder, renotify: true, icon: icon,
        data: { folder: folder, demo: !!demo, hash: '#/alerts' } }]];
    }
    return list.map(function (a) {
      return [titleOf(a), { body: P.dueText(a), tag: 'tabs:' + folder + ':' + a.key, renotify: true, icon: icon, timestamp: Date.parse(a.at),
        data: { folder: folder, demo: !!demo, hash: '#/tasks/' + encodeURIComponent(a.task), key: a.key },
        actions: [{ action: 'open', title: 'Open' }, { action: 'snooze', title: 'Snooze ' + SNOOZE + ' min' }] }];
    });
  }
  function titleOf(a) { return a.title || '(no title)'; }

  return { SNAPSHOT: SNAPSHOT, SYNC: SYNC, WHOSE: WHOSE, SNOOZE: SNOOZE, MANY: MANY, keyOf: keyOf, record: record, change: change, claim: claim, putOff: putOff,
    snapshot: snapshot, notices: notices, titleOf: titleOf };
});
