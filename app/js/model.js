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

  // ---- records of several folders (M9)
  //
  // The base folder is '' and gives the people, the settings and the alert defaults; a restricted folder has a key and
  // a label, and gives lists and tasks. Which folder a record is of is kept beside the records, in m.folderOf, and never
  // in them: the writer refuses a property that is not a field. A file of a restricted folder is named "<label>: <path>"
  // in the problems, in m.blocked and in m.unread, so that two folders with a tasks/tasks.toml are told apart.

  // @relation(STO-0048, scope=function)
  function place(m, folder, path) { return folder ? m.labels.get(folder) + ': ' + path : path; }
  // The folder of a task or a list: '' (the base) for one the model does not have.
  function folderOf(m, kind, id) { return m.folderOf[kind].get(id) || ''; }
  // The name of the file of a record; `id` of a task, or the folder of a file of lists.
  function pathOf(m, kind, id) {
    if (kind === 'task') return place(m, folderOf(m, 'task', id), IO.pathOf('task', id));
    return place(m, kind === 'lists' ? id || '' : '', IO.pathOf(kind));
  }

  // The other way: {folder, path} of the name of a file in the model. Of two labels it may begin with, the longer.
  function fileOf(m, name) {
    var found = { folder: '', path: name }, longest = 0;
    m.labels.forEach(function (label, key) {
      if (label.length >= longest && name.indexOf(label + ': ') === 0) { longest = label.length; found = { folder: key, path: name.slice(label.length + 2) }; }
    });
    return found;
  }

  // The model of the files read by toml-io.parseFile (any order). Files that could not be read are skipped; their
  // problems are kept. `folders`: the restricted folders, [{key, label}], in the order they come after the base; a file
  // of one has its key in `folder`. `journals`: the journals the folders hold, [{folder, id}], known by their names only.
  function build(files, folders, journals) {
    var m = {
      folders: folders || [], labels: new Map(), folderOf: { task: new Map(), list: new Map() },
      // folder -> what its tasks/tasks.toml gives, as the file does: what a save of its lists must keep
      listsOf: new Map(),
      // id -> [{folder, path, data, whole}]: the copies left out of a task that is in more than one folder (STO-0050);
      // `whole`: all that the file says is understood
      twins: new Map(),
      settings: emptySettings(), titles: [], people: [], defaults: { remind_at: REMIND_AT, remind_before: null }, lists: [], tasks: [],
      remind_at_given: null, // as the file gives it: a save of the lists must not write the 09:00 it does not
      problems: [], blocked: new Set(),
      unread: new Set() // files left out whole: what they refer to is not known
    };
    m.folders.forEach(function (f) { m.labels.set(f.key, f.label); });
    var order = new Map([['', 0]].concat(m.folders.map(function (f, i) { return [f.key, i + 1]; })));
    files = files.slice().sort(function (a, b) {
      return order.get(a.folder || '') - order.get(b.folder || '') || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
    });
    var whole = owners(m, files);
    files.forEach(function (file) {
      var folder = file.folder || '', path = place(m, folder, file.path);
      file.problems.forEach(function (p) { m.problems.push(folder ? Object.assign({}, p, { file: place(m, folder, p.file) }) : p); });
      if (file.blocked) m.blocked.add(path);
      var d = file.data;
      if (!d) { m.unread.add(path); return; }
      if (folder && file.kind !== 'lists' && file.kind !== 'task') return; // people and settings are the base's
      if (file.kind === 'task' && folderOf(m, 'task', d.id) !== folder) { leftOut(m, file, folder, path, whole.has(d.id)); return; }
      switch (file.kind) {
        case 'settings': m.settings = { organisation: d.organisation, time_zone: d.time_zone, counters: d.counters, roles: d.roles }; break;
        case 'people': m.titles = d.titles; m.people = d.people; break;
        // @relation(ALR-0002, scope=line)
        case 'lists':
          m.lists = m.lists.concat(d.lists);
          d.lists.forEach(function (l) { m.folderOf.list.set(l.id, folder); });
          m.listsOf.set(folder, { remind_at: d.remind_at, remind_before: d.remind_before, lists: d.lists });
          if (!folder) { m.defaults = { remind_at: d.remind_at || REMIND_AT, remind_before: d.remind_before }; m.remind_at_given = d.remind_at; }
          break;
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
    m.tasks.forEach(function (t) { checkTask(m, t, pathOf(m, 'task', t.id), warn); });
    (journals || []).forEach(function (j) { checkJournal(m, j.folder || '', j.id, warn); });
    found.close();
    return m;
  }

  // Which folder each task is of. One found in more than one, as a move that was not finished leaves it, is of a
  // restricted folder and not of the base, whether or not its file can be read now: to show the copy of the base while
  // the other is held by another program would let two versions grow apart. Of two restricted folders it is of the one
  // that comes first by what the folders themselves hold (the lowest id of their lists; without lists, the ids of their
  // tasks; only two that hold the same tasks go by their names, which are each device's own),
  // and not by the order they were attached in, which differs from one device to another: two people would each be
  // shown another copy, change it, and remove "the other" (Gate C). A file that holds nothing is no record (STO-0038),
  // so it is the task of nobody.
  // @relation(STO-0050, scope=function)
  function owners(m, files) {
    var rank = new Map(), whole = new Set(), held = new Map();
    // in the order of their ids, as build() sorts the files
    files.forEach(function (f) { if (f.folder && f.kind === 'task') { if (!held.has(f.folder)) held.set(f.folder, []); held.get(f.folder).push(f.id); } });
    m.folders.forEach(function (f) { rank.set(f.key, '1' + (held.get(f.key) || []).join(' ') + '\n' + String(f.label).toLowerCase()); });
    files.forEach(function (f) {
      if (!f.folder || f.kind !== 'lists' || !f.data || !f.data.lists.length) return;
      rank.set(f.folder, '0' + f.data.lists.map(function (l) { return l.id; }).sort()[0]);
    });
    files.forEach(function (f) {
      if (f.kind !== 'task' || !U.isId(f.id) || f.empty) return;
      var folder = f.folder || '', now = m.folderOf.task.get(f.id);
      if (now === undefined || (folder && (!now || rank.get(folder) < rank.get(now)))) { m.folderOf.task.set(f.id, folder); whole[f.data ? 'add' : 'delete'](f.id); }
    });
    return whole; // the tasks whose own file is understood
  }
  // The copy of a task in a folder that is not the one it is of: known, reported and not shown. What it names still
  // counts for a delete, as for any file left out (m.blocked).
  // @relation(STO-0050, scope=function)
  function leftOut(m, file, folder, path, shown) {
    var id = file.data.id;
    if (!m.twins.has(id)) m.twins.set(id, []);
    m.twins.get(id).push({ folder: folder, path: path, data: file.data, whole: !file.blocked });
    m.blocked.add(path); m.unread.add(path);
    m.problems.push({ level: 'error', file: path, where: '', message: 'is also in another folder, as ' + pathOf(m, 'task', id) + (shown
      ? ', which is the one shown: a move between folders may not have finished. Compare the two, then remove the one that is not needed'
      : ', which is the task, and is not understood: fix or remove that file first') });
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
    function ref(id, target, file, at, folder) {
      if (!id) return false;
      if (m[target].has(id)) {
        apart(target, id, file, at, folder);
        return true;
      }
      // when the file that would hold it was not read whole (not at all, or with a part left out), its error is the
      // problem to fix, not every reference into it
      var holder = target === 'task' ? pathOf(m, 'task', id) : target === 'list' ? pathOf(m, 'lists', folder) : 'people.toml';
      if (!m.blocked.has(holder)) warn(file, at, 'names ' + target + ' ' + id + ', which does not exist');
      return false;
    }
    // A list of another folder, or a task that somebody who can open this file may not be able to open: only the base is
    // open to everybody who has a restricted folder. It is kept and counted, as it exists.
    // @relation(LNK-0005, scope=function)
    function apart(target, id, file, at, folder) {
      if (target !== 'task' && target !== 'list') return;
      var other = folderOf(m, target, id);
      if (other === folder || (target === 'task' && !other)) return;
      warn(file, at, target === 'list' ? 'names a list of another folder (' + (other ? m.labels.get(other) : 'the base folder') + '): a task belongs in a list of its own folder'
        : 'names a task of the restricted folder ' + m.labels.get(other) + ', which not everybody who has this file can open');
    }
    m.people.forEach(function (p) {
      if (ref(p.title, 'title', 'people.toml', 'people[id ' + p.id + '].title')) r.peopleOfTitle.add(p.title, p.id);
    });
    m.tasks.forEach(function (t) {
      var folder = folderOf(m, 'task', t.id), file = pathOf(m, 'task', t.id);
      if (ref(t.list, 'list', file, 'list', folder)) r.tasksOfList.add(t.list, t.id);
      if (ref(t.assignee, 'person', file, 'assignee')) r.tasksOfPerson.add(t.assignee, t.id);
      t.links.forEach(function (link, i) {
        if (!IO.LINK.test(link)) return; // reported by the field's own rule
        var at = 'links[' + (i + 1) + ']', kind = link.split(':')[0], id = link.slice(kind.length + 1);
        if (LINK_KINDS.indexOf(kind) < 0) { warn(file, at, 'names a ' + kind + ', which is not one of ' + LINK_KINDS.join(', ')); return; }
        if (kind === 'task' && id === t.id) { warn(file, at, 'names the task itself'); return; }
        if ((kind === 'task' || kind === 'person') && !ref(id, kind, file, at, folder)) return;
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
        if (seen.has(key)) { warn(pathOf(m, 'task', t.id), 'tags[' + (i + 1) + ']', 'is the same tag as ' + JSON.stringify(seen.get(key))); return; }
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
    m.listsOf.forEach(function (x, folder) { unique(x.lists, 'name', pathOf(m, 'lists', folder), 'lists', warn); }); // two folders may each have a "Work"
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
    if (copy && m.task.has(copy[1]) && folderOf(m, 'task', copy[1]) === folderOf(m, 'task', t.id)) warn(file, '', 'looks like a copy of ' + pathOf(m, 'task', copy[1]) + ', such as a synchronisation client leaves: compare the two, then remove the one that is not needed');
  }

  // A journal is of the task of its name, in the same folder. One left behind by a move that did not finish, or by a
  // version that does not know journals, says things of a task that the folder no longer has, to whoever reads it. That
  // of a task that is in both folders waits for the two copies (STO-0050).
  // @relation(TSK-0016, scope=function)
  function checkJournal(m, folder, id, warn) {
    var file = place(m, folder, IO.pathOf('journal', id)), of = m.folderOf.task.get(id);
    if (of === folder || (m.twins.get(id) || []).some(function (x) { return x.folder === folder; })) return;
    if (of === undefined) warn(file, '', 'is the journal of a task that is not here: the task may have been deleted, or its file not be synchronised yet. Remove it if the task is gone');
    else warn(file, '', 'is the journal of a task that is in ' + (of ? 'the restricted folder ' + m.labels.get(of) : 'the base folder') + ', so who can open this folder can read what happened to it: remove it, or put it beside its task');
  }

  return { build: build, place: place, folderOf: folderOf, pathOf: pathOf, fileOf: fileOf, emptySettings: emptySettings, LINK_KINDS: LINK_KINDS, REMIND_AT: REMIND_AT };
});
