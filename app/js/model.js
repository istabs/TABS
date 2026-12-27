/*
 * The data folder in memory: the records as read by toml-io.js, indexes by id, what is derived instead of stored
 * (every reverse relation, the tags) and the rules that involve several fields or several records. Nothing here
 * changes a record; a broken rule or a missing reference is reported as a warning and the record is kept as written,
 * so that nothing is lost when it is saved again. The shape is ContractMgr2's model (settings, titles, people,
 * problems, blocked, unread, timeZone, refs), with what TABS adds: defaults, lists, tasks, tags.
 */
// @relation(STO-0013, scope=file)
// @relation(STO-0014, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./util.js') : root.TABS.util, node ? require('./toml-io.js') : root.TABS.tomlIo,
    node ? require('./domain/names.js') : root.TABS.names);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).model = api;
})(typeof self !== 'undefined' ? self : globalThis, function (U, IO, N) {
  'use strict';

  // What a link of a task can name (LNK-0001). Only tasks and people are in the files TABS reads; the others are
  // ContractMgr2's records, kept as written and never reported as missing.
  var LINK_KINDS = ['task', 'person', 'contract', 'tender', 'supplier', 'scope'];
  var REMIND_AT = '09:00'; // the moment of a day without a time, when the folder gives none (ALR-0002)
  // the ids the application gives (util.newId), and what a synchronisation client or a file manager adds to one
  var COPY = /^(n[0-9a-z]{14})-/;

  function emptySettings() { return { organisation: '', time_zone: '', counters: Object.create(null), roles: Object.create(null) }; }

  function multi() {
    var map = new Map();
    map.add = function (k, v) { if (!map.has(k)) map.set(k, []); map.get(k).push(v); };
    map.list = function (k) { return map.get(k) || []; };
    return map;
  }

  // The model of the files read by toml-io.parseFile (any order). Files that could not be read are skipped; their
  // problems are kept.
  function build(files) {
    var m = {
      settings: emptySettings(), titles: [], people: [], defaults: { remind_at: REMIND_AT, remind_before: null }, lists: [], tasks: [],
      remind_at_given: null, // as the file gives it: a save of the lists must not write the 09:00 it does not
      problems: [], blocked: new Set(),
      unread: new Set() // files left out whole: what they refer to is not known
    };
    files.slice().sort(function (a, b) { return a.path < b.path ? -1 : a.path > b.path ? 1 : 0; }).forEach(function (file) {
      file.problems.forEach(function (p) { m.problems.push(p); });
      if (file.blocked) m.blocked.add(file.path);
      var d = file.data;
      if (!d) { m.unread.add(file.path); return; }
      switch (file.kind) {
        case 'settings': m.settings = { organisation: d.organisation, time_zone: d.time_zone, counters: d.counters, roles: d.roles }; break;
        case 'people': m.titles = d.titles; m.people = d.people; break;
        // @relation(ALR-0002, scope=line)
        case 'lists': m.lists = d.lists; m.defaults = { remind_at: d.remind_at || REMIND_AT, remind_before: d.remind_before }; m.remind_at_given = d.remind_at; break;
        case 'task': m.tasks.push(d); break;
      }
    });

    var found = IO.problemList(m.problems);
    function warn(file, at, message) { found.add('warning', file, at, message); }

    var index = function (list) { var map = new Map(); list.forEach(function (r) { map.set(r.id, r); }); return map; };
    m.title = index(m.titles); m.person = index(m.people); m.list = index(m.lists); m.task = index(m.tasks);

    m.timeZone = timeZone(m.settings, warn);
    deriveRefs(m, warn);
    deriveTags(m, warn);
    checkLookups(m, warn);
    m.tasks.forEach(function (t) { checkTask(m, t, IO.pathOf('task', t.id), warn); });
    found.close();
    return m;
  }

  // The zone of "today", of the day of a moment and of a due time: the browser's own zone could give two people
  // different days.
  // @relation(STO-0016, scope=function)
  function timeZone(settings, warn) {
    var zone = settings.time_zone;
    if (!zone) return IO.DEFAULT_TIME_ZONE;
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone });
      return zone;
    } catch (e) {
      warn('settings.toml', 'time_zone', 'is not a time zone (such as Europe/Lisbon); ' + IO.DEFAULT_TIME_ZONE + ' is used');
      return IO.DEFAULT_TIME_ZONE;
    }
  }

  /* --------------------------------- reverse relations --------------------------------- */

  // Every relation is stored on one side (STO-0013); the other side is derived here. A reference to something that
  // does not exist is reported and left out of the derived lists. Who created or completed a task may name a person
  // that was deleted: it is read as nobody, without a warning.
  // @relation(STO-0013, scope=function)
  // @relation(LNK-0001, scope=function)
  function deriveRefs(m, warn) {
    var r = m.refs = { peopleOfTitle: multi(), tasksOfList: multi(), tasksOfPerson: multi(), tasksOfLink: multi() };
    function ref(id, target, file, at) {
      if (!id) return false;
      if (m[target].has(id)) return true;
      // when the file that would hold it was not read whole (not at all, or with a part left out), its error is the
      // problem to fix, not every reference into it
      if (!m.blocked.has(target === 'task' ? IO.pathOf('task', id) : target === 'list' ? IO.pathOf('lists') : 'people.toml')) warn(file, at, 'names ' + target + ' ' + id + ', which does not exist');
      return false;
    }
    m.people.forEach(function (p) {
      if (ref(p.title, 'title', 'people.toml', 'people[id ' + p.id + '].title')) r.peopleOfTitle.add(p.title, p.id);
    });
    m.tasks.forEach(function (t) {
      var file = IO.pathOf('task', t.id);
      if (ref(t.list, 'list', file, 'list')) r.tasksOfList.add(t.list, t.id);
      if (ref(t.assignee, 'person', file, 'assignee')) r.tasksOfPerson.add(t.assignee, t.id);
      t.links.forEach(function (link, i) {
        if (!IO.LINK.test(link)) return; // reported by the field's own rule
        var at = 'links[' + (i + 1) + ']', kind = link.split(':')[0], id = link.slice(kind.length + 1);
        if (LINK_KINDS.indexOf(kind) < 0) { warn(file, at, 'names a ' + kind + ', which is not one of ' + LINK_KINDS.join(', ')); return; }
        if (kind === 'task' && id === t.id) { warn(file, at, 'names the task itself'); return; }
        if ((kind === 'task' || kind === 'person') && !ref(id, kind, file, at)) return;
        r.tasksOfLink.add(link, t.id);
      });
    });
  }

  // The tags in use: key (names.name_key) -> {name, tasks: [ids]}. A tag has no record of its own; "Legal" and
  // " legal" are one tag, shown as most tasks write it (of equals, the first by its characters).
  // @relation(LST-0002, scope=function)
  function deriveTags(m, warn) {
    var written = new Map();
    m.tags = new Map();
    m.tasks.forEach(function (t) {
      var seen = new Map();
      t.tags.forEach(function (tag, i) {
        var name = U.collapse(tag), key = N.name_key(tag);
        if (!name) return; // reported by the field's own rule
        if (seen.has(key)) { warn(IO.pathOf('task', t.id), 'tags[' + (i + 1) + ']', 'is the same tag as ' + JSON.stringify(seen.get(key))); return; }
        seen.set(key, tag);
        if (!m.tags.has(key)) { m.tags.set(key, { name: name, tasks: [] }); written.set(key, new Map()); }
        m.tags.get(key).tasks.push(t.id);
        written.get(key).set(name, (written.get(key).get(name) || 0) + 1);
      });
    });
    m.tags.forEach(function (tag, key) {
      var best = 0;
      written.get(key).forEach(function (n, name) { if (n > best || (n === best && name < tag.name)) { best = n; tag.name = name; } });
    });
  }

  /* --------------------------------- rules --------------------------------- */

  // Names that must be unique, compared as the services compare them (names.name_key).
  // @relation(PPL-0001, scope=function)
  // @relation(LST-0001, scope=function)
  var SINGULAR = { titles: 'title', people: 'person', lists: 'list' };
  function unique(list, field, file, array, warn) {
    var seen = new Map();
    list.forEach(function (rec) {
      var k = N.name_key(rec[field]);
      if (!U.collapse(rec[field])) return; // blank: reported by the field's own rule
      if (seen.has(k)) warn(file, array + '[id ' + rec.id + '].' + field, 'is the same as that of ' + SINGULAR[array] + ' ' + seen.get(k));
      else seen.set(k, rec.id);
    });
  }

  function checkLookups(m, warn) {
    unique(m.titles, 'name', 'people.toml', 'titles', warn);
    unique(m.people, 'ref', 'people.toml', 'people', warn);
    unique(m.lists, 'name', IO.pathOf('lists'), 'lists', warn);
    if (!m.blocked.has('people.toml')) {
      Object.keys(m.settings.roles).forEach(function (id) {
        if (!m.person.has(id)) warn('settings.toml', 'roles.' + id, 'names person ' + id + ', which does not exist');
      });
    }
  }

  // The rules between the fields of a task.
  // @relation(TSK-0002, scope=function)
  // @relation(REC-0001, scope=function)
  // @relation(ALR-0001, scope=function)
  function checkTask(m, t, file, warn) {
    if (t.start && t.due && t.start > t.due) warn(file, 'start', 'is after the due date');
    if (t.due_time && !t.due) warn(file, 'due_time', 'is given without a due date, so it is not used');
    if (t.status !== 'done') {
      ['done_at', 'done_by'].forEach(function (k) { if (t[k]) warn(file, k, 'is given but the task is not done'); });
    }
    var r = t.repeat;
    if (r) {
      if (r.from === 'due' && !t.due) warn(file, 'repeat', 'counts from the due date, and there is none');
      // counted from the day of completion, the next date is that day plus the interval: there is no day to aim at
      if (r.weekdays.length && (r.unit !== 'weeks' || r.from === 'done')) warn(file, 'repeat.weekdays', r.unit !== 'weeks' ? 'is used only when the unit is weeks' : 'is not used when the repetition counts from the completion');
      if (r.day !== null && ((r.unit !== 'months' && r.unit !== 'years') || r.from === 'done')) warn(file, 'repeat.day', r.unit !== 'months' && r.unit !== 'years' ? 'is used only when the unit is months or years' : 'is not used when the repetition counts from the completion');
      if (r.until && t.due && t.due > r.until) warn(file, 'repeat.until', 'is before the due date');
    }
    t.reminders.forEach(function (x) {
      var at = 'reminders[id ' + x.id + ']';
      if ((x.before === null) === (x.at === null)) warn(file, at, x.at ? 'has both minutes before the due date and a moment; the moment is used' : 'has neither minutes before the due date nor a moment, so it reminds of nothing');
      else if (x.before !== null && !t.due) warn(file, at, 'counts from the due date, and there is none, so it reminds of nothing');
    });
    // a synchronisation client's copy whose name is still an id ("n0mbx2k4w1a7f3q-macbook") would be a second task
    // @relation(STO-0029, scope=line)
    var copy = COPY.exec(t.id);
    if (copy && m.task.has(copy[1])) warn(file, '', 'looks like a copy of ' + IO.pathOf('task', copy[1]) + ', such as a synchronisation client leaves: compare the two, then remove the one that is not needed');
  }

  return { build: build, emptySettings: emptySettings, LINK_KINDS: LINK_KINDS, REMIND_AT: REMIND_AT };
});
