/*
 * The journal of a task (domain/tasks/journal.js): what a person writes in it, and what the actions on tasks note there.
 *
 *   add_entry(repo, actor, id, text)                      writes an entry: who can change the task
 *   edit_entry(repo, actor, id, entry, text, shown)       corrects one: who wrote it, or an administrator. The entry
 *                                                         keeps who wrote it and when, and says who corrected it last
 *   delete_entry(repo, actor, id, entry, shown)           the same
 *   noteOf(repo, m, actor, folder)      what a change of a task kept in `folder` gives the repository as its `note`
 *   movedNote(repo, m, actor, to)       the same for a task that goes to the folder `to`
 *   acting(m, actor)                   the id of who acts, as a task and its journal keep it
 *   leaving(repo, m, task, from)        what the journal of a task that leaves a folder holds: {entries, changes} (numbers)
 *
 * `shown`: the entry as the page showed it; one that is no longer so is not changed (STO-0047). An entry is written in the
 * journal and nowhere else, so it is never in conflict with a change of the task. What the application noted by itself
 * can't be changed in it.
 */
// @relation(TSK-0019, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../domain/tasks/journal.js') : root.TABS.taskJournal, node ? require('./common.js') : root.TABS.services.common,
    node ? require('../util.js') : root.TABS.util);
  if (node) module.exports = api;
  else ((root.TABS = root.TABS || {}).services = root.TABS.services || {}).journal = api;
})(typeof self !== 'undefined' ? self : globalThis, function (J, C, U) {
  'use strict';

  var MAX = 5000; // characters of an entry, as in toml-io.js

  // The id of who acts, as a record keeps it: a person of the folder, or null. While the file of the people can't be
  // read (held by another program for a moment, when a save reads the folder again), nobody is known: who acts is then
  // who the page said, and not nobody (Gate D). The same in a journal and in the task (created_by, done_by).
  // @relation(TSK-0017, scope=function)
  // @relation(TSK-0010, scope=function)
  // @relation(TSK-0011, scope=function)
  function acting(m, actor) {
    var id = C.actorId(m, actor);
    return id === null && actor && U.isId(actor.person) && m.unread.has('people.toml') ? actor.person : id;
  }

  // Who acts, and when, as every line and entry says it: the reference too, which stays when the person is deleted.
  // @relation(TSK-0017, scope=function)
  function who(repo, m, actor) {
    var id = acting(m, actor), p = id ? m.person.get(id) : null;
    return { at: repo.instant(), by: id, by_name: (p && p.ref) || '' };
  }

  /* ---------- what people write ---------- */

  function textOf(raw, stored) {
    return C.form(function (add) {
      var t = C.text(add, 'text', raw, { required: true, max: MAX, stored: stored });
      return t === null || t === stored ? t : t.replace(/\r\n?/g, '\n');
    });
  }

  // @relation(TSK-0019, scope=function)
  async function add_entry(repo, actor, id, text) {
    C.need(actor, 'editor');
    var m = repo.model, task = C.lookup(repo, m, 'task', id, 'task');
    var entry = Object.assign({ id: repo.newId() }, who(repo, m, actor), { text: textOf(text), edited_at: null, edited_by: null, edited_by_name: '' });
    await repo.changeJournal(task.id, function (j) { return { entries: j.entries.concat(entry), changes: j.changes }; });
    return entry;
  }

  // Whose entry is it to correct? Of one that nobody signed, only an administrator's.
  // @relation(TSK-0019, scope=function)
  function may_change(m, actor, entry) {
    var mine = C.actorId(m, actor);
    return !!actor && (actor.role === 'admin' || (actor.role === 'editor' && mine !== null && mine === entry.by));
  }

  // The entry `id` of the journal `j`, for the person acting to change.
  // @relation(TSK-0019, scope=function)
  // @relation(STO-0047, scope=function)
  function mine(m, actor, j, id, shown) {
    var e = j.entries.filter(function (x) { return x.id === id; })[0];
    if (!e) throw C.ServiceError('That entry of the journal no longer exists.', { name: 'NotFound' });
    if (!may_change(m, actor, e)) throw C.ServiceError('Only who wrote an entry of the journal, or an administrator, can change it.', { name: 'Forbidden' });
    if (shown && (shown.text !== e.text || (shown.edited_at || null) !== e.edited_at)) {
      throw C.ServiceError('That entry was changed since this page showed it, so nothing was done. The page shows it now as it is: do it again if it is still right.', { name: 'Changed' });
    }
    return e;
  }

  // @relation(TSK-0019, scope=function)
  async function edit_entry(repo, actor, id, entry, text, shown) {
    C.need(actor, 'editor');
    var m = repo.model, task = C.lookup(repo, m, 'task', id, 'task'), out;
    await repo.changeJournal(task.id, function (j) {
      var e = mine(m, actor, j, entry, shown), t = textOf(text, e.text), by = who(repo, m, actor);
      // who corrects it now, nobody included: never who corrected it before
      out = t === e.text ? e : Object.assign({}, e, { text: t, edited_at: by.at, edited_by: by.by, edited_by_name: by.by_name });
      return out === e ? null : { entries: j.entries.map(function (x) { return x === e ? out : x; }), changes: j.changes };
    });
    return out;
  }

  // @relation(TSK-0019, scope=function)
  async function delete_entry(repo, actor, id, entry, shown) {
    C.need(actor, 'editor');
    var m = repo.model, task = C.lookup(repo, m, 'task', id, 'task');
    await repo.changeJournal(task.id, function (j) {
      var e = mine(m, actor, j, entry, shown);
      return { entries: j.entries.filter(function (x) { return x !== e; }), changes: j.changes };
    });
  }

  /* ---------- what is noted by itself ---------- */

  // @relation(TSK-0017, scope=function)
  function noteOf(repo, m, actor, folder) {
    var by = who(repo, m, actor), names = J.namesOf(m, folder);
    return function (before, after) { return J.changesOf(before, after, names, by); };
  }

  // That it came from another folder, not from which: the name of a folder is of who attached it.
  // @relation(TSK-0020, scope=function)
  function movedNote(repo, m, actor, to) {
    var by = who(repo, m, actor), rest = noteOf(repo, m, actor, to);
    return function (before, after) { return [Object.assign({}, by, { field: 'folder', from: '', to: '' })].concat(rest(before, after)); };
  }

  // One that is not understood is a refusal: the person could not be told what would be lost, or shown to others.
  // @relation(TSK-0020, scope=function)
  async function leaving(repo, m, task, from) {
    var j = await repo.journal(task.id, from);
    if (j.blocked || !j.data) {
      var p = j.problems[0];
      throw C.ServiceError("The journal of '" + task.title + "' can't be read, so it can't be told what would become of it, and nothing was saved" + (p ? ': ' + p.file + ' ' + p.message : '') + '.', { name: 'Unreadable', paths: p ? [p.file] : [] });
    }
    return { entries: j.data.entries.length, changes: j.data.changes.length + j.waiting.length };
  }

  return { add_entry: add_entry, edit_entry: edit_entry, delete_entry: delete_entry, may_change: may_change, acting: acting, noteOf: noteOf, movedNote: movedNote, leaving: leaving };
});
