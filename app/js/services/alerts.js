/*
 * The calendar file: to download, with this device's choices, or kept in the data folder as tasks/calendar.ics for the
 * calendar programs of everybody who has the folder, and then with the tasks of everybody. It changes no record.
 */
// @relation(ALR-0011, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./common.js') : root.TABS.services.common, node ? require('../domain/tasks/ics.js') : root.TABS.ics);
  if (node) module.exports = api;
  else ((root.TABS = root.TABS || {}).services = root.TABS.services || {}).alerts = api;
})(typeof self !== 'undefined' ? self : globalThis, function (C, I) {
  'use strict';

  // opts: {kind: 'events' or 'todos', whose, before} (domain/tasks/ics.js)
  function calendar(repo, actor, opts) {
    var org = repo.model.settings.organisation;
    return I.calendar(repo.model, { now: repo.instant(), person: actor.person, whose: opts.whose, before: opts.before,
      kind: opts.kind === 'todos' ? 'todos' : 'events', name: 'Tasks' + (org ? ' · ' + org : '') });
  }

  // Returns {written}: false when the file already says the same.
  // @relation(ALR-0011, scope=function)
  // Everybody who subscribes to it loses what is not in it, so it is made from the folder as it is now, and not while a
  // task, the lists or the settings are not known.
  async function save_calendar(repo, actor, kind) {
    C.need(actor, 'editor');
    await C.reread(repo);
    var m = repo.model;
    C.waitFor(repo, m, C.blockedFiles(m, ['task', 'lists', 'settings']).filter(function (p) { return m.unread.has(p) && C.isRecord(p); }), "The calendar can't be saved",
      function (n) { return 'it would lack what ' + (n === 1 ? 'that file holds' : 'those files hold'); });
    return { written: await repo.saveCalendar(calendar(repo, actor, { kind: kind, whose: 'all' }), I.same) };
  }

  return { calendar: calendar, save_calendar: save_calendar };
});
