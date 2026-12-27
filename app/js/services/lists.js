/*
 * The lists of tasks and what the folder says about alerts: both in tasks/tasks.toml, so each action writes one file.
 *
 * An editor or an administrator adds, changes and orders lists; only an administrator deletes one, when no task is in
 * it (a list no longer used is archived), and changes the alert defaults. Fields that are not given are left as they
 * are. Returns the record as it is after the save; repo.model is never changed.
 */
// @relation(LST-0003, scope=file)
// @relation(ALR-0006, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../toml-io.js') : root.TABS.tomlIo, node ? require('../domain/tasks/board.js') : root.TABS.taskBoard,
    node ? require('./common.js') : root.TABS.services.common);
  if (node) module.exports = api;
  else ((root.TABS = root.TABS || {}).services = root.TABS.services || {}).lists = api;
})(typeof self !== 'undefined' ? self : globalThis, function (IO, B, C) {
  'use strict';

  var MINUTES = IO.SCHEMAS.lists.top.filter(function (f) { return f.name === 'remind_before'; })[0];

  function listsFile(m, changes) {
    return { kind: 'lists', data: Object.assign({ remind_at: m.remind_at_given, remind_before: m.defaults.remind_before, lists: m.lists }, changes) };
  }

  // `fields`: name (at most 100, of no other list), colour (one of toml-io's), archived. A new list goes last.
  // @relation(LST-0003, scope=function)
  // `seen`: what repo.seen('lists') gave when the form was drawn (STO-0045).
  // @relation(STO-0045, scope=function)
  async function save_list(repo, actor, id, fields, seen) {
    C.need(actor, 'editor');
    var m = repo.model, self = C.existing(repo, m, 'list', id, 'list');
    var v = C.form(function (add) {
      var out = {};
      if (!self || C.given(fields, 'name')) {
        out.name = C.uniqueName(add, 'name', C.text(add, 'name', C.field(fields, 'name'), { required: true, max: 100, stored: self ? self.name : undefined }), m.lists, 'name', self,
          function (n) { return "There is already a list called '" + n + "'."; });
      }
      if (C.given(fields, 'colour')) out.colour = C.oneOf(add, 'colour', fields.colour, IO.COLOURS, 'grey');
      if (C.given(fields, 'archived')) out.archived = C.bool(fields.archived);
      return out;
    });
    var rec, lists = m.lists;
    if (self) {
      rec = Object.assign({}, self, v);
      lists = lists.map(function (l) { return l === self ? rec : l; });
    } else {
      rec = Object.assign({ id: repo.newId(), colour: 'grey', position: null, archived: false, created_at: repo.instant() }, v);
      lists = placed(lists.concat(rec), rec, lists.length);
    }
    await repo.save([listsFile(m, { lists: lists })], C.seenOf('lists', null, seen));
    return repo.model.list.get(rec.id);
  }

  // The lists with `moved` at place `index`.
  function placed(lists, moved, index) {
    var at = new Map(B.place(lists, moved, index).map(function (c) { return [c.id, c.position]; }));
    return lists.map(function (l) { return at.has(l.id) ? Object.assign({}, l, { position: at.get(l.id) }) : l; });
  }

  // Put a list before the list `before`, or last when it is null or no longer there.
  // @relation(LST-0003, scope=function)
  async function move_list(repo, actor, id, before) {
    C.need(actor, 'editor');
    var m = repo.model, self = C.existing(repo, m, 'list', id, 'list');
    if (!self) throw C.ServiceError('That list no longer exists.', { name: 'NotFound' });
    if (before === id) return self;
    var others = m.lists.filter(function (l) { return l !== self; }).sort(B.compare).map(function (l) { return l.id; });
    var index = others.indexOf(before);
    await repo.save([listsFile(m, { lists: placed(m.lists, self, index < 0 ? others.length : index) })]);
    return repo.model.list.get(id);
  }

  // @relation(LST-0003, scope=function)
  // @relation(STO-0022, scope=function)
  // @relation(STO-0030, scope=function)
  async function delete_list(repo, actor, id, seen) {
    C.need(actor, 'admin');
    await C.reread(repo);
    var m = repo.model, self = C.existing(repo, m, 'list', id, 'list');
    if (!self) throw C.ServiceError('That list no longer exists.', { name: 'NotFound' });
    C.unchanged(repo, 'lists', null, seen, "The file of '" + self.name + "'");
    C.needReadable(repo, m, ['task'], "'" + self.name + "'");
    var tasks = m.refs.tasksOfList.list(self.id).map(function (t) { return m.task.get(t); });
    if (tasks.length) {
      throw C.ServiceError("'" + self.name + "' has " + C.count(tasks.length, 'task', 'tasks') + ", so it can't be deleted. Move them to another list, or archive this one.",
        { name: 'InUse', blockers: tasks });
    }
    await repo.save([listsFile(m, { lists: m.lists.filter(function (l) { return l !== self; }) })]);
  }

  // `fields`: remind_at (HH:MM; empty: 09:00) and remind_before (0 to 525600 minutes; empty: no reminder).
  // @relation(ALR-0006, scope=function)
  // @relation(STO-0045, scope=function)
  async function save_defaults(repo, actor, fields, seen) {
    C.need(actor, 'admin');
    var m = repo.model;
    var v = C.form(function (add) {
      var out = {};
      if (C.given(fields, 'remind_at')) out.remind_at = C.time(add, 'remind_at', fields.remind_at);
      if (C.given(fields, 'remind_before')) out.remind_before = C.int(add, 'remind_before', fields.remind_before, MINUTES.lo, MINUTES.hi);
      return out;
    });
    await repo.save([listsFile(m, v)], C.seenOf('lists', null, seen));
    return repo.model.defaults;
  }

  return { save_list: save_list, move_list: move_list, delete_list: delete_list, save_defaults: save_defaults };
});
