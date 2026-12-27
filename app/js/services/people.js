/*
 * People and their titles (people.toml), as ContractMgr2's services/lookups.js keeps them. An editor or an administrator
 * adds and changes them; only an administrator deletes one, when nothing uses it. Fields that are not given are left
 * as they are.
 *
 * In a folder ContractMgr2 also uses, a person may manage a contract or follow a tender, which TABS does not read
 * (LNK-0002): there TABS deletes nobody.
 */
// @relation(PPL-0002, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./common.js') : root.TABS.services.common);
  if (node) module.exports = api;
  else ((root.TABS = root.TABS || {}).services = root.TABS.services || {}).people = api;
})(typeof self !== 'undefined' ? self : globalThis, function (C) {
  'use strict';

  var CONTRACTMGR = ['contracts', 'tenders', 'scopes-history.toml']; // what of ContractMgr2 can name a person

  function peopleFile(titles, people) { return { kind: 'people', data: { titles: titles, people: people } }; }
  function replace(list, self, rec) { return self ? list.map(function (r) { return r === self ? rec : r; }) : list.concat(rec); }
  function without(list, rec) { return list.filter(function (r) { return r !== rec; }); }
  function gone(what) { return C.ServiceError('That ' + what + ' no longer exists.', { name: 'NotFound' }); }

  // `seen`, here and for a title: what repo.seen('people') gave when the form was drawn (STO-0045).
  // `fields`: ref (at most 30, of no other person), name (200), title (an id), organisation (100), role (100: the
  // function of the person, not the role of settings.toml).
  // @relation(PPL-0002, scope=function)
  // @relation(STO-0040, scope=function)
  // @relation(STO-0045, scope=function)
  async function save_person(repo, actor, id, fields, seen) {
    C.need(actor, 'editor');
    var m = repo.model, self = C.existing(repo, m, 'person', id, 'person');
    var v = C.form(function (add) {
      var out = {};
      if (!self || C.given(fields, 'ref')) {
        out.ref = C.uniqueName(add, 'ref', C.text(add, 'ref', C.field(fields, 'ref'), { required: true, max: 30, stored: self ? self.ref : undefined }), m.people, 'ref', self,
          function (r) { return "There is already a person with the reference '" + r + "'."; });
      }
      [['name', 200], ['organisation', 100], ['role', 100]].forEach(function (f) {
        if (C.given(fields, f[0])) out[f[0]] = C.text(add, f[0], fields[f[0]], { max: f[1], stored: self ? self[f[0]] : undefined });
      });
      if (C.given(fields, 'title')) out.title = C.link(add, 'title', fields.title, m, 'title', self ? self.title : null);
      return out;
    });
    var rec = Object.assign({}, self || { id: repo.newId(), name: '', title: null, organisation: '', role: '' }, v);
    await repo.save([peopleFile(m.titles, replace(m.people, self, rec))], C.seenOf('people', null, seen));
    return repo.model.person.get(rec.id);
  }

  // Is the folder ContractMgr2's too? Asked of the storage, as TABS does not read those files.
  // @relation(LNK-0002, scope=function)
  async function shared(repo) {
    try {
      return (await repo.storage.list('')).some(function (e) { return CONTRACTMGR.indexOf(e.name) >= 0; });
    } catch (e) {
      throw C.ServiceError('The data folder could not be read again, so nothing was saved: ' + String(e && e.message ? e.message : e).replace(/\.$/, '') + '.', { name: 'ReadFailed' });
    }
  }

  // Refused while a task is assigned to the person or links to them, or they have a role in the folder. Who created or
  // completed a task may be deleted: they read as nobody.
  // @relation(PPL-0002, scope=function)
  // @relation(STO-0021, scope=function)
  // @relation(STO-0022, scope=function)
  // @relation(STO-0030, scope=function)
  async function delete_person(repo, actor, id, seen) {
    C.need(actor, 'admin');
    if (await shared(repo)) {
      throw C.ServiceError("This folder is also ContractMgr2's, whose contracts and tenders may name this person, and TABS does not read them. Delete the person in ContractMgr2.", { name: 'InUse' });
    }
    await C.reread(repo);
    var m = repo.model, p = C.existing(repo, m, 'person', id, 'person');
    if (!p) throw gone('person');
    var label = "'" + C.personLabel(p) + "'";
    C.unchanged(repo, 'people', null, seen, 'The file of ' + label);
    C.needFolders(repo, label);
    C.needReadable(repo, m, ['task', 'settings'], label);
    var ids = new Set(m.refs.tasksOfPerson.list(p.id).concat(m.refs.tasksOfLink.list('person:' + p.id)));
    var tasks = Array.from(ids).map(function (t) { return m.task.get(t); });
    if (tasks.length) {
      throw C.ServiceError(label + ' is named by ' + C.count(tasks.length, 'task', 'tasks') + ", so they can't be deleted.", { name: 'InUse', blockers: tasks });
    }
    if (C.has(m.settings.roles, p.id)) {
      throw C.ServiceError(label + ' has the role ' + m.settings.roles[p.id] + " in this folder, so they can't be deleted. Change the role in Settings first.", { name: 'InUse' });
    }
    await repo.save([peopleFile(m.titles, without(m.people, p))]);
  }

  // `fields`: name (at most 50, of no other title).
  // @relation(PPL-0002, scope=function)
  // @relation(STO-0045, scope=function)
  async function save_title(repo, actor, id, fields, seen) {
    C.need(actor, 'editor');
    var m = repo.model, self = C.existing(repo, m, 'title', id, 'title');
    var v = C.form(function (add) {
      return { name: C.uniqueName(add, 'name', C.text(add, 'name', C.field(fields, 'name'), { required: true, max: 50, stored: self ? self.name : undefined }), m.titles, 'name', self,
        function (n) { return "There is already a title '" + n + "'."; }) };
    });
    var rec = Object.assign({}, self || { id: repo.newId() }, v);
    await repo.save([peopleFile(replace(m.titles, self, rec), m.people)], C.seenOf('people', null, seen));
    return repo.model.title.get(rec.id);
  }

  // A title is named only by the people of the file the delete writes: a problem in it refuses the save.
  // @relation(PPL-0002, scope=function)
  // @relation(STO-0030, scope=function)
  async function delete_title(repo, actor, id, seen) {
    C.need(actor, 'admin');
    await C.reread(repo);
    var m = repo.model, t = C.existing(repo, m, 'title', id, 'title');
    if (!t) throw gone('title');
    C.unchanged(repo, 'people', null, seen, "The file of '" + t.name + "'");
    var holders = m.refs.peopleOfTitle.list(t.id).map(function (p) { return m.person.get(p); });
    if (holders.length) {
      throw C.ServiceError("'" + t.name + "' is held by " + C.count(holders.length, 'person', 'people') + ", so it can't be deleted.", { name: 'InUse', blockers: holders });
    }
    await repo.save([peopleFile(without(m.titles, t), m.people)]);
  }

  return { save_person: save_person, delete_person: delete_person, save_title: save_title, delete_title: delete_title };
});
