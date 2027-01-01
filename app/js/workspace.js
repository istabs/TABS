/*
 * The base folder and the restricted folders of a person as one repository: what repo.js is for one folder, with the
 * same members, so that the services and the pages use either (M9). Without a restricted folder the shell uses a Repo.
 *
 *   new Workspace(storage, opts)    the base folder; opts as for Repo, and `limit`: milliseconds a restricted folder has
 *                                   to answer when it is read (30 000)
 *   ws.attach({key, name, storage, had})   adds a restricted folder and reads it: its state, as in folders(). `had`: it
 *                                   held files when it was last used, so that finding none is a loss and not a new folder
 *   ws.attachAll([folder])          the same for several, read at the same time: their states
 *   ws.detach(key)                  forgets a folder: nothing of it stays in the model
 *   ws.retry(key, {storage, empty}) reads again a folder that could not be used; `empty`: the person knows it is empty
 *   ws.folders()                    [{key, name, label, state, reason, message, files, shown, emptied}], in the order attached:
 *                                   state 'open', 'read-only' or 'unavailable'; `reason` of the last: 'failed' (it
 *                                   can't be read), 'empty', 'own' (it is a data folder of its own) or 'clash' (it has a
 *                                   list of another folder); `shown`: its records are in the model; `emptied`: it is
 *                                   unavailable because it has no file any more, which retry(key, {empty}) accepts
 *   ws.move({id, from, to, data, journal, note}, {seen, base})   a task to another folder with its journal, see below
 *   ws.journal(id, folder), changeJournal(id, fn), removeJournal(id, folder), unnoted   as those of Repo, in the folder of
 *                                   the task, or in the one said (the copy of a task, a task that was deleted);
 *                                   journal() is refused, 'unavailable', for a folder that can't be read now
 *   load, refresh, save, seen, saveCalendar, newId, instant, model, files, storage, readOnly   as those of Repo
 *
 * Each folder has a Repo of its own, unchanged: its conflicts, its files not understood and its absence are its own. A
 * restricted folder that fails never makes a load or a refresh fail, and the base failing is what it was: the RepoError
 * of the base. A folder lost after it was read keeps what was read, as the base does (STO-0035).
 *
 * A share can neither answer nor fail, and a call to it can't be taken back. A restricted folder is therefore read into
 * a copy of its repository, which takes its place only once it was read, in a turn of the queue: what comes after the
 * limit waits for the next reading, and never changes what a page was drawn from under it (STO-0057). The base has no
 * limit, as without it there is nothing to show, and neither has a write, which may have been done.
 *
 * ws.model is that of the files of every folder that can be used (model.js). A file of a restricted folder is named
 * "<label>: <path>" wherever a path is given or taken: model, problems, files, opts.hold, opts.seen, errors.
 *
 * The journal of a task is only ever in the folder of the task (TSK-0020). What becomes of it when the task leaves a
 * folder, by a move or because a copy is removed, is said by the caller: 'with' (joined to that of the task where it
 * now is), 'without' (lost) or 'none' (there is none). Out of the base it always goes along; out of a restricted folder
 * nothing said is 'none', and one that holds something all the same refuses the whole before anything is written; a
 * file with nothing in it is no journal to ask about, and goes with the old file of the task (Gate D). Once the
 * task is where it should be, a journal that could not follow is the RepoError 'journal': the task has moved.
 *
 * A change goes to the folder of its record: change.folder when given ('' is the base), else the one the model says; a
 * new task goes with its list. Before anything is written, guard() refuses what would put in a folder a list or a link
 * that belongs to a more restricted one, whatever the service that asks (SEC-0008).
 */
// @relation(STO-0048, scope=file)
// @relation(STO-0049, scope=file)
// @relation(STO-0051, scope=file)
// @relation(STO-0057, scope=file)
// @relation(SEC-0008, scope=file)
// @relation(TSK-0020, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./util.js') : root.TABS.util, node ? require('./toml-io.js') : root.TABS.tomlIo,
    node ? require('./model.js') : root.TABS.model, node ? require('./repo.js') : root.TABS.repo,
    node ? require('./domain/tasks/journal.js') : root.TABS.taskJournal);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).workspace = api;
})(typeof self !== 'undefined' ? self : globalThis, function (U, IO, M, R, J) {
  'use strict';

  var MAX_LABEL = 60; // characters of a folder's name shown before each of its files
  var OWN = ['settings', 'people']; // the files that make a folder a data folder of its own
  var LIMIT = 30000; // how long a restricted folder is waited for: shorter would leave out a share that is only slow

  function Workspace(storage, opts) {
    this.opts = opts || {};
    this.base = new R.Repo(storage, this.opts);
    this.storage = storage;
    this.readOnly = this.base.readOnly;
    this.limit = this.opts.limit || LIMIT;
    // {key, name, label, repo, had, loaded, failed: message or null, refused: a write was refused, reason: 'own', 'empty', 'clash' or null,
    // silent: it did not answer in time, and was not read since, waiting: the reading not taken yet, see read()}
    this.restricted = [];
    this.queue = Promise.resolve();
    // the workspace itself, also for an object made from it: the page runs a service again on Object.create(repo) with
    // its saves forced (main.js), and what a member called on that object changed, the queue and the model, was the
    // object's own; the workspace kept the model of before a move, and sent the next save to the old folder (Gate C)
    this.own = this;
    this._join();
  }

  Workspace.prototype._serial = R.Repo.prototype._serial;
  Workspace.prototype.newId = function () { return this.base.newId(); };
  Workspace.prototype.instant = function () { return this.base.instant(); };

  // Why a restricted folder can't be read. The storage speaks of the data folder, and of choosing it again; a restricted
  // one is attached. A folder the browser has to be asked for again, as after it was closed, is only that.
  // @relation(STO-0049, scope=function)
  // @relation(STO-0054, scope=function)
  function lossOf(e) {
    if (e && e.code === 'gone') {
      return (e.cause ? 'it is no longer there. It was moved, renamed or deleted, or the drive or share that holds it is not connected'
        : 'it has no file any more. It was moved, renamed or emptied, or another folder is now where it was') + '. Put it back, or detach it and attach it where it is now';
    }
    if (e && e.name === 'NotAllowedError') return 'the browser has to be allowed to use it again';
    return reasonOf(e);
  }
  function wasEmptied(e) { return !!e && e.code === 'gone' && !e.cause; }
  function reasonOf(e) { return String(e && e.message ? e.message : e && e.name ? e.name : e).replace(/\.$/, ''); }

  // The label of a folder: its name on one line, without the marks that turn a text around, not too long, and of no other
  // folder attached.
  // @relation(STO-0048, scope=function)
  function labelFor(name, others) {
    // composed, and without the marks nobody sees: two names that look the same are the same
    var shown = String(name === null || name === undefined ? '' : name).normalize('NFC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\u2800\u115f\u1160\u3164\uffa0]/g, ' ').replace(/[\p{Default_Ignorable_Code_Point}\p{Cf}]/gu, '');
    var base = Array.from(U.collapse(shown)).slice(0, MAX_LABEL).join('').trim() || 'folder';
    // nor of the base, which the pages call the data folder
    var taken = new Set(['data folder'].concat(others.map(function (f) { return f.label.toLowerCase(); }))), label = base, n = 2;
    while (taken.has(label.toLowerCase())) label = base + ' (' + n++ + ')';
    return label;
  }

  Workspace.prototype._folder = function (key) {
    var f = this.restricted.filter(function (x) { return x.key === key; })[0];
    if (!f) throw R.RepoError('unavailable', 'That folder is not attached, so nothing was saved.', { paths: [] });
    return f;
  };
  Workspace.prototype._repo = function (key) { return key ? this._folder(key).repo : this.base; };

  /* ---------- the folders and their states ---------- */

  // Whether the records of a folder can be part of the model: null, or why not. `lists`: the ids of the lists of the
  // folders before it. A list in two folders means that one is a copy of the other: its tasks would be taken for those
  // of the wrong list.
  // @relation(STO-0049, scope=function)
  // @relation(STO-0051, scope=function)
  function whyNot(f, lists) {
    if (!f.loaded) return 'failed';
    var own = false, clash = false;
    f.repo.files.forEach(function (x) {
      if (OWN.indexOf(x.parsed.kind) >= 0) own = true;
      if (x.parsed.kind === 'lists' && x.parsed.data) x.parsed.data.lists.forEach(function (l) { if (lists.has(l.id)) clash = true; });
    });
    return own ? 'own' : f.had && !f.repo.files.size ? 'empty' : clash ? 'clash' : null;
  }

  function messageOf(f) {
    var name = 'The restricted folder “' + f.label + '” ';
    switch (f.reason || (f.failed !== null ? 'failed' : '')) {
      case 'own': return name + 'has a settings.toml or a people.toml: it is a data folder of its own, with its own people, so it can\'t be used with this one.';
      case 'empty': return name + 'has no file, and it had some when it was last used: it may have been moved, or not be synchronised yet.';
      case 'clash': return name + 'has a list with the id of a list of another folder, as a copy of that folder has, so it can\'t be used with it.';
      case 'failed': return name + 'can\'t be read' + (f.failed ? ': ' + f.failed : '') + '.' + (f.loaded ? ' The page shows what it read before.' : '');
      default: return '';
    }
  }

  // @relation(STO-0049, scope=function)
  Workspace.prototype.folders = function () {
    return this.restricted.map(function (f) {
      var reason = f.reason || (f.failed !== null ? 'failed' : null);
      return { key: f.key, name: f.name, label: f.label, state: reason ? 'unavailable' : f.repo.readOnly || f.refused ? 'read-only' : 'open',
        reason: reason, message: messageOf(f), files: f.repo.files.size, shown: !f.reason, emptied: reason === 'empty' || (reason === 'failed' && !!f.emptied) };
    });
  };

  // The joint model, built again only when something of it changed: a save compares the model it was made from (STO-0006).
  Workspace.prototype._join = function () {
    var was = this.parts, parts = [this.base.model], lists = new Set(), files = [], problems = [], shown = [], journals = [];
    var add = function (key, repo) {
      repo.files.forEach(function (x) {
        files.push(key ? Object.assign({}, x.parsed, { folder: key }) : x.parsed);
        if (x.parsed.kind === 'lists' && x.parsed.data) x.parsed.data.lists.forEach(function (l) { lists.add(l.id); });
      });
      repo.journals.forEach(function (id) { journals.push({ folder: key, id: id }); });
      problems.push([key, repo.folderProblems]);
    };
    add('', this.base);
    this.restricted.forEach(function (f) {
      f.reason = whyNot(f, lists);
      parts.push(f.key, f.label, f.reason, f.repo.model);
      if (f.reason) return;
      shown.push({ key: f.key, label: f.label });
      add(f.key, f.repo);
    });
    if (was && was.length === parts.length && was.every(function (x, i) { return x === parts[i]; })) return this.model;
    var m = M.build(files, shown, journals);
    problems.forEach(function (x) {
      x[1].forEach(function (p) { m.problems.push(x[0] ? Object.assign({}, p, { file: M.place(m, x[0], p.file) }) : p); });
    });
    this.parts = parts;
    this.model = m;
    return m;
  };

  // The files of the model, by the names it gives them.
  Object.defineProperty(Workspace.prototype, 'files', { get: function () {
    var m = this.model, out = new Map(this.base.files);
    this.restricted.forEach(function (f) { if (!f.reason) f.repo.files.forEach(function (x, p) { out.set(M.place(m, f.key, p), x); }); });
    return out;
  } });

  // `id`: of a task; of a file of lists, the key of its folder.
  // @relation(STO-0045, scope=function)
  // `files`: the files a view was drawn from (a copy of `this.files`), for an action of a row (STO-0047).
  Workspace.prototype.seen = function (kind, id, files) {
    var folder = kind === 'task' ? M.folderOf(this.model, 'task', id) : kind === 'lists' ? id || '' : '';
    if (!files) return this._repo(folder).seen(kind, id);
    var f = files.get(M.place(this.model, folder, IO.pathOf(kind, id)));
    return f && typeof f.text === 'string' ? f.text : null;
  };

  /* ---------- reading ---------- */

  function nothing() { return { changed: [], added: [], removed: [] }; }

  // Begins to read a restricted folder into `repo`: what changed since it was read, or (`whole`) all of it. `had`: it is
  // expected to have files. Nothing of the folder is changed until take().
  // @relation(STO-0057, scope=function)
  function read(repo, whole, had, hold) {
    var w = { repo: repo, whole: whole, had: had, over: false, out: nothing(), error: null };
    w.done = (whole ? repo.load().then(function () { w.out.added = Array.from(repo.files.keys()); }) : repo.refresh({ hold: hold, quiet: true }).then(function (out) { w.out = out; }))
      .catch(function (e) { w.error = e || new Error('unknown'); }).then(function () { w.over = true; });
    return w;
  }
  // The same files and model, for a reading that may end when nobody waits for it: a Repo replaces both, and never
  // changes them in place.
  function copyOf(repo) { return Object.assign(Object.create(R.Repo.prototype), repo); }
  function again(f, hold) { return read(f.loaded ? copyOf(f.repo) : new R.Repo(f.repo.storage, f.opts), !f.loaded, f.had, hold); }

  // What was read becomes the folder, or why it could not be read its state.
  // @relation(STO-0049, scope=function)
  function take(f, w) {
    f.waiting = null;
    // one that was read and is asked for whole (retry) keeps what was read when it has nothing now
    var lost = !w.error && w.whole && f.loaded && w.had && !w.repo.files.size ? { code: 'gone' } : w.error;
    if (lost) { f.failed = lossOf(lost); f.emptied = wasEmptied(lost); return nothing(); }
    w.repo.unnoted = f.repo.unnoted; // what could not be written yet is not in what was read
    w.repo.unsure = f.repo.unsure;
    f.repo = w.repo;
    f.had = w.had || w.repo.files.size > 0;
    f.loaded = true;
    f.failed = null;
    f.silent = false;
    return w.out;
  }

  // Waits for a reading as long as the limit, and takes it; one that is not over by then is taken by a later reading.
  // @relation(STO-0057, scope=function)
  async function inTime(f, w, limit) {
    var timer;
    await Promise.race([w.done, new Promise(function (r) { timer = setTimeout(r, limit); })]);
    clearTimeout(timer);
    if (w.over) return take(f, w);
    var n = Math.max(1, Math.round(limit / 1000));
    f.waiting = w;
    f.silent = true;
    f.emptied = false;
    f.failed = 'it did not answer in ' + n + (n === 1 ? ' second' : ' seconds') + '. The drive or share that holds it is slow or not connected. Once it answers it is used within a minute or two; Try again asks it anew';
    return nothing();
  }

  // Reads a restricted folder, or what changed in it. It never throws: what fails is the state of that folder. One that
  // did not answer in time is waited for no more until it was read, or each minute would hold the page again: it is
  // asked, once, and the next reading takes what came. What came late is as old as the answer: it is read once more, and
  // is back only when that is in time, as a service that reads the folders before it decides takes them for what they are.
  // @relation(STO-0049, scope=function)
  // @relation(STO-0057, scope=function)
  async function readFolder(f, hold, limit) {
    if (!f.silent) return await inTime(f, again(f, hold), limit);
    // a save is under way, over the text its form was drawn from: it finds the folder unavailable, not another text
    if (hold.length || (f.waiting && !f.waiting.over)) return nothing();
    var out = f.waiting ? take(f, f.waiting) : nothing();
    if (f.silent) { f.waiting = again(f, []); return out; }
    var more = await inTime(f, again(f, []), limit);
    ['changed', 'added', 'removed'].forEach(function (k) { more[k].forEach(function (p) { if (out[k].indexOf(p) < 0) out[k].push(p); }); });
    return out;
  }

  // Throws only when the base can't be read: the whole is then as it was.
  // @relation(STO-0048, scope=function)
  // @relation(STO-0049, scope=function)
  Workspace.prototype.load = function () { var ws = this.own; return ws._serial(ws._load.bind(ws)); };
  Workspace.prototype._load = async function () {
    var limit = this.limit;
    await this.base.load();
    await Promise.all(this.restricted.map(function (f) { return readFolder(f, [], limit); }));
    return this._join();
  };

  // As Repo.refresh, for every folder; one that could not be read is tried again. `folders` in what it returns: the
  // state of a folder changed, so the page is drawn again even when no file did.
  // @relation(STO-0048, scope=function)
  // @relation(STO-0049, scope=function)
  Workspace.prototype.refresh = function (opts) { var ws = this.own; return ws._serial(ws._refresh.bind(ws, opts)); };
  Workspace.prototype._refresh = async function (opts) {
    var self = this, m = this.model, hold = (opts && opts.hold) || [], states = JSON.stringify(this.folders());
    var out = await this.base.refresh({ hold: hold, quiet: true }); // what waits for a journal: _noteAgain, once every folder was read
    var each = await Promise.all(this.restricted.map(function (f) { return readFolder(f, within(m, f.key, hold), self.limit); }));
    this._join();
    await this._noteAgain();
    each.forEach(function (r, i) {
      var f = self.restricted[i];
      if (f.reason) return; // nothing of it is shown
      ['changed', 'added', 'removed'].forEach(function (k) { out[k] = out[k].concat(r[k].map(function (p) { return f.label + ': ' + p; })); });
    });
    // the number of files of a folder is no state
    var bare = function (text) { return text.replace(/"files":\d+,/g, ''); };
    out.folders = bare(states) !== bare(JSON.stringify(this.folders()));
    return out;
  };

  // The lines that wait for a journal, tried again now that the folders were read: in this turn of the queue, and not by
  // the reading of a restricted folder itself, which may end when nobody waits for it.
  // A task that left the base took its journal along, whoever moved it (TSK-0020): the lines that waited for it in the
  // base follow it, as tried, since the journal that went may have them. Those of a task that left a restricted folder
  // are dropped with it by its Repo: whether its journal went along was another person's answer (Gate D).
  // @relation(TSK-0018, scope=function)
  // @relation(TSK-0020, scope=function)
  Workspace.prototype._noteAgain = async function () {
    var self = this, m = this.model;
    this.base.unnoted.forEach(function (x, id) {
      var key = m.task.has(id) ? M.folderOf(m, 'task', id) : '';
      if (!key || !x.lines.length) return;
      var to = self._repo(key), there = to.unnoted.get(id), lines = x.lines.concat(there ? there.lines : []);
      to.unnoted.set(id, { lines: lines, why: x.why, tried: lines.length });
      self.base.unnoted.delete(id);
    });
    await this.base._noteAgain();
    for (var i = 0; i < this.restricted.length; i++) {
      var f = this.restricted[i];
      if ((f.repo.unnoted.size || f.repo.unsure.size) && !f.reason && f.failed === null && !f.refused) await f.repo._noteAgain();
    }
  };

  // The paths of `paths` that are of the folder `key`, as that folder names them.
  function within(m, key, paths) {
    if (!m.labels.has(key)) return [];
    var start = M.place(m, key, '');
    return paths.filter(function (p) { return p.indexOf(start) === 0; }).map(function (p) { return p.slice(start.length); });
  }

  // @relation(STO-0048, scope=function)
  Workspace.prototype.attach = async function (folder) { return (await this.attachAll([folder]))[0]; };
  // @relation(STO-0048, scope=function)
  Workspace.prototype.attachAll = function (list) { var ws = this.own; return ws._serial(ws._attach.bind(ws, list)); };
  Workspace.prototype._attach = async function (list) {
    var self = this, all = this.restricted.slice(), limit = this.limit, fresh = list.map(function (folder) {
      if (!folder || typeof folder.key !== 'string' || !folder.key) throw new Error('A restricted folder needs a key');
      if (all.some(function (f) { return f.key === folder.key; })) throw new Error('That folder is already attached: ' + folder.key);
      var f = { key: folder.key, name: folder.name, label: labelFor(folder.name, all), repo: new R.Repo(folder.storage, self.opts), opts: self.opts,
        had: !!folder.had, loaded: false, failed: null, refused: false, reason: null, silent: false, waiting: null };
      all.push(f);
      return f;
    });
    await Promise.all(fresh.map(function (f) { return readFolder(f, [], limit); }));
    this.restricted = all;
    this._join();
    return this.folders().filter(function (x) { return fresh.some(function (f) { return f.key === x.key; }); });
  };

  Workspace.prototype.detach = function (key) { var ws = this.own; return ws._serial(async function () {
    ws.restricted = ws.restricted.filter(function (f) { return f.key !== key; });
    ws._join();
  }); };

  // `opts.storage`: another handle on it, once the browser allowed it again.
  // @relation(STO-0049, scope=function)
  Workspace.prototype.retry = function (key, opts) { return this.own._serial(async function () {
    var f = this._folder(key), empty = !!(opts && opts.empty), storage = (opts && opts.storage) || f.repo.storage;
    f.refused = false;
    // whole, so that a folder still out of reach keeps what was read of it; a call that hangs is given up for this one
    await inTime(f, read(new R.Repo(storage, this.opts), true, f.had && !empty, []), this.limit);
    this._join();
    return this.folders().filter(function (x) { return x.key === key; })[0];
  }.bind(this.own)); };

  /* ---------- writing ---------- */

  // The folder a change is for.
  // @relation(STO-0048, scope=function)
  function target(m, c) {
    if (typeof c.folder === 'string') return c.folder;
    if (c.folder !== undefined) refuse('It can\'t be told which folder that is for, so nothing was saved.');
    if (c.kind !== 'task') return '';
    if (m.folderOf.task.has(c.id)) return M.folderOf(m, 'task', c.id);
    var list = c.data && c.data.list;
    return list ? M.folderOf(m, 'list', list) : ''; // a list that is not known: guard refuses it
  }
  function refuse(message) { throw R.RepoError('folder', message, { paths: [] }); }

  // What must never be written in a folder: a list of another one, a task that is of another one, and a link to a task
  // its readers may not be able to open. The services say it to the person in their own words; this holds whatever
  // they do (Gate C: a page, an undo or a later service that is wrong must not be what puts a title where everybody
  // reads it). What the file already had is no news to who reads it, and stays (STO-0040).
  // `from`: in a move, the folder the task leaves (undefined: it stays where it is). Only a move takes a task to another
  // folder; what it had in the base is no news anywhere, and what it had in a restricted folder is news everywhere else.
  // @relation(SEC-0008, scope=function)
  // @relation(LNK-0005, scope=function)
  function guard(m, c, folder, from) {
    var moving = from !== undefined;
    // a journal is written with what it holds, by what knows which task it is of
    if (c.kind === 'journal') refuse('The journal of a task is not saved as a file, so nothing was saved.');
    if (c.kind !== 'task' && c.kind !== 'lists') {
      if (folder) refuse('Only lists and tasks are kept in a restricted folder, so nothing was saved.');
      return;
    }
    if (c.kind === 'task' && !moving && !c.remove && m.folderOf.task.has(c.id) && M.folderOf(m, 'task', c.id) !== folder) {
      refuse('The task ' + c.id + ' is of another folder, and only moving it takes it to this one. Nothing was saved.');
    }
    if (c.remove || !c.data) return;
    if (c.kind === 'lists') {
      (c.data.lists || []).forEach(function (l) {
        if (m.folderOf.list.has(l.id) && M.folderOf(m, 'list', l.id) !== folder) refuse('The list ' + l.id + ' is of another folder, so nothing was saved.');
      });
      return;
    }
    var was = moving ? null : m.task.get(c.id), list = c.data.list;
    var had = was ? was.links : moving && from === '' ? m.task.get(c.id).links : [];
    if (list && !(was && was.list === list)) {
      if (!m.list.has(list)) refuse('The list of the task is not known, so it can\'t be told which folder it is of, and nothing was saved.');
      if (M.folderOf(m, 'list', list) !== folder) refuse('A task belongs in a list of its own folder, so nothing was saved.');
    }
    (c.data.links || []).forEach(function (x) {
      if (typeof x !== 'string' || x.indexOf('task:') !== 0) return; // not a text: the writer refuses it
      var id = x.slice(5), other = M.folderOf(m, 'task', id);
      if (id === c.id || had.indexOf(x) >= 0) return; // the task itself is no other
      if (other && other !== folder) {
        refuse('A link to a task of the restricted folder ' + m.labels.get(other) + ' can\'t be kept here: not everybody who has this folder can open it. Nothing was saved.');
      }
      // one that is not found may be in a folder that can't be read now
      if (!m.task.has(id)) refuse('A link to the task ' + id + ', which is not known, can\'t be kept: it can\'t be told who may open that task. Nothing was saved.');
    });
  }

  // A folder as a person is told it.
  function nameOf(m, key) { return key ? 'the restricted folder “' + m.labels.get(key) + '”' : 'the base folder'; }

  // @relation(STO-0048, scope=function)
  // @relation(STO-0049, scope=function)
  Workspace.prototype._usable = function (key) {
    if (!key) return;
    var f = this._folder(key);
    // also one that is still shown: the next reading, each minute or asked for, says when it is back
    if (f.reason || f.failed !== null) throw R.RepoError('unavailable', messageOf(f) + ' Nothing was saved.', { paths: [] });
    if (f.repo.readOnly || f.refused) throw R.RepoError('read-only', 'The restricted folder “' + f.label + '” can only be read, so nothing was saved.', { paths: [] });
  };

  // Writes `changes` in order. Those of one folder are one save of that folder, with all its checks. Of several folders,
  // each run of the same folder is one save: what every folder must allow is asked before the first, and one refused
  // after another was written is 'partial', as a write that fails half way is.
  // @relation(STO-0048, scope=function)
  // @relation(SEC-0008, scope=function)
  Workspace.prototype.save = function (changes, opts) {
    var ws = this.own, base = (opts && opts.base) || ws.model;
    return ws._serial(ws._save.bind(ws, changes, opts || {}, base));
  };
  Workspace.prototype._save = async function (changes, opts, base) {
    var self = this, m = this.model, runs = [], written = [], copies = [], left = null;
    if (base !== m) throw R.RepoError('stale', 'The data folder was read again or another change was saved while this one was being made, so nothing was written. Try again.');
    (changes || []).forEach(function (c) {
      var folder = target(m, c), last = runs[runs.length - 1];
      self._usable(folder);
      guard(m, c, folder);
      // the copy of a task that is in another folder (STO-0050): see _whole and _still
      if (c.remove && c.kind === 'task' && m.folderOf.task.has(c.id) && M.folderOf(m, 'task', c.id) !== folder) copies.push({ id: c.id, own: M.folderOf(m, 'task', c.id), folder: folder, journal: journalOf(c, folder) });
      var bare = { kind: c.kind, id: c.id };
      if (c.remove) bare.remove = true; else { bare.data = c.data; bare.note = c.note; }
      if (last && last.folder === folder) last.changes.push(bare); else runs.push({ folder: folder, changes: [bare] });
    });
    if (runs.length > 1 && this.readOnly) throw R.RepoError('read-only', 'The folder is open for reading only.');
    for (var k = 0; k < copies.length; k++) {
      await this._whole(m, copies[k]);
      await this._journalFree(m, copies[k].id, copies[k].folder, copies[k].own, copies[k].journal);
    }
    try {
      for (var i = 0; i < runs.length; i++) {
        await this._saveIn(runs[i], opts, written);
        for (var j = 0; j < copies.length; j++) {
          if (copies[j].folder !== runs[i].folder) continue;
          await this._still(m, copies[j].own, copies[j].folder, IO.pathOf('task', copies[j].id));
          left = (await this._takeJournal(m, { id: copies[j].id, from: copies[j].folder, to: copies[j].own, journal: copies[j].journal })) || left;
        }
        runs[i].changes.forEach(function (c) { written.push(M.place(m, runs[i].folder, IO.pathOf(c.kind, c.id))); });
      }
    } finally { this._join(); }
    if (left) throw left;
    return this.model;
  };

  // Before the copy of a task is removed, the task itself is read where it is kept: a copy is the last of a task whose
  // folder was lost after it was read, or whose file was deleted there since (Gate C).
  // @relation(STO-0050, scope=function)
  Workspace.prototype._whole = async function (m, copy) {
    var f = copy.own ? this._folder(copy.own) : null, repo = this._repo(copy.own), path = IO.pathOf('task', copy.id), name = M.place(m, copy.own, path), now;
    if (f && (f.reason || f.failed !== null)) throw R.RepoError('unavailable', messageOf(f) + ' The task itself can\'t be read now, so its copy was not removed.', { paths: [] });
    if (!m.task.has(copy.id)) refuse(name + ' is not understood, so the copy of its task, which may be the only one that is, was not removed.');
    try { now = await repo.storage.read(path, IO.MAX_FILE); } catch (e) {
      throw R.RepoError('write', name + ' could not be read to check it, so its copy was not removed: ' + reasonOf(e), { paths: [], failed: name, cause: e });
    }
    if (!now || now.text !== repo.files.get(path).text) {
      throw R.RepoError('conflict', name + ' was ' + (now ? 'changed' : 'deleted') + ' since it was read, so its copy was not removed. Reload to see the task as it is.',
        { paths: [name], removed: now ? [] : [name], overwrite: false });
    }
  };

  // After a file of a task was removed in `gone` because the task is also in `kept`: is it still there? Two folders
  // attached that are one and the same (the same share reached by two ways) show every task as a task and its copy, and
  // removing "the copy" removes the only file; so do two people who each remove one of the two files at the same
  // moment. It is then written again, and said.
  // @relation(STO-0052, scope=function)
  Workspace.prototype._still = async function (m, kept, gone, path) {
    var repo = this._repo(kept), there = true;
    // a folder that is no longer there reads as a file that is not: it is asked for what it holds
    try {
      there = !!(await repo.storage.read(path, 0));
      if (!there) await repo._scan(); // gone with its folder: thrown
    } catch (e) { there = true; /* it can't be told: nothing is done */ }
    if (there) return;
    var what = 'Removing ' + M.place(m, gone, path) + ' left the task in no folder: ' + nameOf(m, kept) + ' and ' + nameOf(m, gone) +
      ' are the same folder attached twice, or its other file was removed elsewhere at that very moment. ';
    try { await repo.storage.write(path, repo.files.get(path).text); } catch (e) {
      throw R.RepoError('write', what + 'It could not be written again: ' + reasonOf(e) + '.', { paths: [], failed: M.place(m, kept, path), cause: e });
    }
    try { await this._repo(gone).refresh(); } catch (e) { /* the next reading sees it */ }
    throw R.RepoError('folder', what + 'The task was written again. If the two are one folder, detach one of them.', { paths: [] });
  };

  // One run of changes, all of one folder.
  Workspace.prototype._saveIn = async function (run, opts, written) {
    var m = this.model, repo = this._repo(run.folder), o = { force: opts.force };
    if (opts.seen) {
      o.seen = {};
      Object.keys(opts.seen).forEach(function (p) {
        if (!run.folder) o.seen[p] = opts.seen[p];
        else within(m, run.folder, [p]).forEach(function (x) { o.seen[x] = opts.seen[p]; });
      });
    }
    try { await repo.save(run.changes, o); } catch (e) { throw this._told(e, run.folder, written); } finally { this._wrote(run.folder); }
  };

  // A folder this application left with no file is an empty folder, not one that was lost (STO-0049): `had` is what
  // makes the difference when it is read.
  Workspace.prototype._wrote = function (key) {
    var f = key ? this._folder(key) : null;
    if (f && f.loaded && f.failed === null) f.had = f.repo.files.size > 0;
  };

  // An error of the repository of a folder, as that of the whole: its files by their names here, after what other
  // folders already saved. A restricted folder that is gone is not the data folder gone.
  // @relation(STO-0049, scope=function)
  Workspace.prototype._told = function (e, folder, written) {
    if (!e || e.name !== 'RepoError') return e;
    var m = this.model, f = folder ? this._folder(folder) : null, extra = {}, code = e.code, message = e.message;
    var named = function (p) { return M.place(m, folder, p); };
    ['paths', 'removed', 'failed', 'overwrite', 'busy', 'changed', 'cause'].forEach(function (k) { if (e[k] !== undefined) extra[k] = e[k]; });
    if (f) {
      if (extra.paths) extra.paths = extra.paths.map(named);
      if (extra.removed) extra.removed = extra.removed.map(named);
      if (extra.failed) extra.failed = named(extra.failed);
      if (code === 'gone') { code = 'unavailable'; f.failed = message = lossOf(e); f.emptied = wasEmptied(e); message += '. Nothing was saved.'; }
      // The browser can't say beforehand that a shared folder is only to be read: the first write refused tells it
      // (which of the two names it gives depends on the browser and on the share)
      if (e.cause && ['NotAllowedError', 'NoModificationAllowedError'].indexOf(e.cause.name) >= 0 && (code === 'write' || code === 'partial') && !/ could not be read to (check|add to) it/.test(e.message)) f.refused = true;
      message = f.label + ': ' + message;
    }
    if (written.length) {
      return R.RepoError('partial', written.join(', ') + ' saved, but ' + message, { paths: written.concat(code === 'partial' ? extra.paths : []), failed: extra.failed || (extra.paths || [])[0], cause: e });
    }
    return R.RepoError(code, message, extra);
  };

  // Moves a task: writes it as `c.data` in the folder c.to, reads it back, and only then removes it from c.from. What can
  // be known beforehand is asked before the first write: both folders can be written, and the file is still what was read
  // (`opts.seen`: what its form was drawn from). A conflict can only be reloaded: overwriting would be the end of a
  // change nobody saw, with the file that held it.
  // When it can't be removed the new copy is taken back, but only while the old file is seen to be there: a remove that
  // failed after it was done would leave none. What can't be put right leaves both, which the model reports (STO-0050).
  // `c.journal`: what becomes of its journal (see the top of this file); `c.note(before, after)`: the lines for it.
  // @relation(TSK-0013, scope=function)
  Workspace.prototype.move = function (c, opts) {
    var ws = this.own, base = (opts && opts.base) || ws.model;
    return ws._serial(ws._move.bind(ws, c, opts || {}, base));
  };
  Workspace.prototype._move = async function (c, opts, base) {
    var self = this, m = this.model, path = IO.pathOf('task', c.id);
    if (base !== m) throw R.RepoError('stale', 'The data folder was read again or another change was saved while this one was being made, so nothing was written. Try again.');
    if (!m.task.has(c.id) || M.folderOf(m, 'task', c.id) !== c.from || c.from === c.to) refuse('The task is not where it was to be moved from, so nothing was saved.');
    this._usable(c.from); this._usable(c.to);
    var from = this._repo(c.from), to = this._repo(c.to), old = M.place(m, c.from, path), fresh = M.place(m, c.to, path);
    if (from.readOnly || to.readOnly) throw R.RepoError('read-only', 'The folder is open for reading only.');
    guard(m, { kind: 'task', id: c.id, data: c.data }, c.to, c.from);
    // who reads a task that links to it, and has not the folder it goes to, would be left with a link to nothing
    if (c.to && m.refs.tasksOfLink.list('task:' + c.id).some(function (id) { return M.folderOf(m, 'task', id) !== c.to; })) {
      refuse('The task is linked from a task outside ' + nameOf(m, c.to) + ', so it was not moved there.');
    }
    var known = from.files.get(path), now, before = to.files.get(path), why, removed = false;
    var how = journalOf(c, c.from), left;
    await this._journalFree(m, c.id, c.from, c.to, how);
    try { now = await from.storage.read(path, IO.MAX_FILE); } catch (e) {
      throw R.RepoError('write', old + ' could not be read to check it before moving it, so nothing was saved: ' + reasonOf(e), { paths: [], failed: old, cause: e });
    }
    if (!now || now.text !== known.text || (opts.seen !== undefined && opts.seen !== known.text)) {
      throw R.RepoError('conflict', old + ' was ' + (now ? 'changed' : 'deleted') + ' since it was read, so it was not moved. Reload to see it as it is, then move it again.',
        { paths: [old], removed: now ? [] : [old], overwrite: false });
    }
    try {
      try { await to.save([{ kind: 'task', id: c.id, data: c.data }]); } catch (e) {
        var told = this._told(e, c.to, []);
        if (told.code === 'conflict') told.overwrite = false;
        throw told;
      }
      try {
        var back = await to.storage.read(path, IO.MAX_FILE);
        if (!back || back.text !== to.files.get(path).text) throw new Error('the new file does not read back as it was written');
        await from.save([{ kind: 'task', id: c.id, remove: true }]);
        removed = true;
      } catch (e) { why = this._told(e, c.from, []); }
      this._wrote(c.from); this._wrote(c.to);
      if (!removed) await this._undo(c, from, to, before, old, fresh, why); // thrown, but for the one that ends well
      else await this._still(m, c.to, c.from, path); // the two folders may be one
      var said = noted(c, known, to.files.get(path));
      left = await this._takeJournal(m, { id: c.id, from: c.from, to: c.to, journal: how, lines: said.lines });
      if (said.why && !to.unnoted.has(c.id)) to.unnoted.set(c.id, { lines: [], why: said.why });
    } finally { self._join(); }
    if (left) throw left;
    return this.model;
  };

  // What the save of a move changed. A note that throws is a defect: it is said, and holds nothing back.
  // @relation(TSK-0018, scope=function)
  function noted(c, was, now) {
    if (typeof c.note !== 'function') return { lines: [], why: '' };
    try { return { lines: c.note(was.parsed.data, now.parsed.data) || [], why: '' }; } catch (e) { return { lines: [], why: reasonOf(e) }; }
  }

  /* ---------- the journal of a task that leaves a folder ---------- */

  // What was said becomes of it. Who has a restricted folder has the base too, so nothing is asked of what leaves the base.
  // @relation(TSK-0020, scope=function)
  // @relation(SEC-0008, scope=function)
  function journalOf(c, from) { return !from || c.journal === 'with' ? 'with' : c.journal === 'without' ? 'without' : 'none'; }
  // Does the journal read (Repo._readJournal) say anything? A file that a save interrupted, or a person, left with
  // nothing in it does not: nobody is asked about it, and it keeps no task where it is.
  // @relation(TSK-0020, scope=function)
  function holds(was) { return was.data.entries.length + was.data.changes.length > 0; }

  // Before anything is written: can the journal of the task `id` leave `from` for `to` as `how` says? One that can't be
  // read holds the task back: nobody can say what would be lost, or shown to others.
  // @relation(TSK-0020, scope=function)
  Workspace.prototype._journalFree = async function (m, id, from, to, how) {
    var at = from, was, waiting;
    try {
      was = await this._repo(from)._readJournal(id);
      waiting = this._repo(from).unnoted.has(id) && this._repo(from).unnoted.get(id).lines.length > 0;
      // the old file is removed too: never one the disk only gives because it ignores capitals
      if (was.there) this._repo(from)._journalWay(id);
      at = to;
      if (was.there || waiting) this._repo(to)._journalWay(id);
      await this._repo(to)._readJournal(id);
    } catch (e) {
      var told = this._told(e, at, []);
      throw R.RepoError(told.code, told.message.replace(/\.$/, '') + '. What the journal of the task says would be lost or left behind, so nothing was saved.', { paths: told.paths || [], failed: told.failed, cause: e });
    }
    if (how === 'none' && (holds(was) || waiting)) {
      refuse('The task has a journal, ' + M.place(m, from, IO.pathOf('journal', id)) + ', and it was not said whether it goes with it, so nothing was saved.');
    }
  };

  // The task c.id was in c.from and is now in c.to: its journal follows as c.journal says, c.lines are noted there, and
  // the old file goes, once the new one was read back. Without the journal, out of a restricted folder, only that the
  // task came from another folder is noted: what else the save changed was said to those who had that folder. Returns
  // what went wrong, for the caller to throw once the rest is done, or null. Lines that can't be written wait (TSK-0018).
  // @relation(TSK-0020, scope=function)
  // @relation(SEC-0008, scope=function)
  Workspace.prototype._takeJournal = async function (m, c) {
    var id = c.id, path = IO.pathOf('journal', id), from = this._repo(c.from), to = this._repo(c.to), all = c.journal === 'with';
    var waiting = from.unnoted.has(id) ? from.unnoted.get(id).lines : [], noted = false, why = null;
    var lines = all ? c.lines || [] : (c.lines || []).filter(function (l) { return l.field === 'folder'; }).map(function (l) { return Object.assign({}, l, { from: '', to: '' }); });
    from.unnoted.delete(id); // the task is not there any more
    var later = function (e) {
      noted = true;
      var x = to.unnoted.get(id);
      var left = (x ? x.lines : []).concat(all ? waiting : [], lines);
      if (left.length) to.unnoted.set(id, { lines: left, why: reasonOf(e), tried: left.length });
    };
    try {
      await to._locked(async function () {
        var was = await from._readJournal(id), before = to.unnoted.has(id) ? to.unnoted.get(id).lines : [], next = null, now;
        if (c.journal === 'none' && holds(was)) throw new Error('it came while the task was being moved');
        try {
          await to._changeJournal(id, function (j) {
            next = all ? J.join(j, was.data) : { entries: j.entries, changes: j.changes };
            next.changes = J.resumed(next.changes, before.concat(all ? waiting : [])).concat(lines);
            if (IO.serialize('journal', next) === IO.serialize('journal', j)) next = null;
            return next;
          });
          noted = true;
          to.unnoted.delete(id);
        } catch (e) {
          if (all && was.there) throw e;
          later(e); // as after any other save: the task is saved
        }
        if (!was.there) return;
        if (all && next) {
          now = await to.storage.read(path, IO.MAX_FILE);
          if (!now || now.text !== IO.serialize('journal', next)) throw new Error('the new file does not read back as it was written');
        }
        now = await from.storage.read(path, IO.MAX_FILE);
        if (now && now.text !== was.text) throw new Error('it was changed while the task was being moved');
        if (now) await from.storage.remove(path);
      });
      from.journals.delete(id);
    } catch (e) {
      if (!noted) later(e);
      why = e;
    }
    if (!why) return null;
    return R.RepoError('journal', 'its journal could not be ' + (all ? 'taken along' : 'removed from where it was') + ': ' + reasonOf(why) + '. ' + M.place(m, c.from, path) + ' may still be there, for who can open that folder to read.',
      { paths: [M.place(m, c.from, path)], cause: why });
  };

  // The task is in both folders and should be in the first: takes the new copy back, or says that both are there. The one
  // case that ends well is the old file gone after all.
  // @relation(TSK-0013, scope=function)
  Workspace.prototype._undo = async function (c, from, to, before, old, fresh, why) {
    var path = IO.pathOf('task', c.id), both = false, there = null, reason = reasonOf(why && why.cause || why); // what the storage said, once
    try {
      there = await from.storage.read(path, IO.MAX_FILE);
      if (there) {
        await to.save([before ? { kind: 'task', id: c.id, data: before.parsed.data } : { kind: 'task', id: c.id, remove: true }]);
        this._wrote(c.to); // left as it was, also with no file
      } else {
        // a folder that is no longer there reads as a file that is not (storage.js): only one that can still be listed,
        // and is not another, empty, put in its place, has lost the file
        from._notEmptied(await from._scan());
        if (!(await to.storage.read(path, 0))) await to.storage.write(path, to.files.get(path).text); // in neither: written again, even in a folder left with no file
      }
    } catch (e) { both = true; }
    if (!there && !both) { try { await from.refresh(); } catch (e) { /* the next reading sees it gone */ } this._wrote(c.from); return this._join(); }
    if (!both && why && why.code === 'conflict') {
      throw R.RepoError('conflict', old + ' was changed since it was read, so the task was not moved. Reload to see it as it is, then move it again.', { paths: [old], removed: [], overwrite: false });
    }
    if (!both) throw R.RepoError('write', old + ' could not be removed, so the task was not moved: ' + reason + '.', { paths: [], failed: old, cause: why });
    throw R.RepoError('partial', 'The task was written as ' + fresh + ', but ' + old + ' could not be removed: ' + reason + '. It may now be in both folders: see Problems.',
      { paths: [fresh], failed: old, cause: why });
  };

  // `folder`: which calendar, always said: that of a folder must have no task of a more restricted one, and here it is
  // only text.
  // @relation(SEC-0008, scope=function)
  Workspace.prototype.saveCalendar = function (text, same, folder) { return this.own._serial(async function () {
    if (typeof folder !== 'string') refuse('It was not said which folder the calendar is of, so nothing was saved.');
    this._usable(folder);
    try { return await this._repo(folder).saveCalendar(text, same); } catch (e) { throw this._told(e, folder, []); }
  }.bind(this.own)); };

  /* ---------- the journals ---------- */

  // The journal of a task where the task is, or in `folder`; its problems by the names of this model. Not in the queue, as
  // that of Repo. A folder that can't be read now is not asked, though its tasks are still shown: it may never answer
  // (STO-0057), and what waits for a journal, such as a move, would wait for good (Gate D). Refused then: 'unavailable'.
  // @relation(TSK-0016, scope=function)
  // @relation(STO-0057, scope=function)
  Workspace.prototype.journal = async function (id, folder) {
    var ws = this.own, m = ws.model, key = typeof folder === 'string' ? folder : M.folderOf(m, 'task', id), f = key ? ws._folder(key) : null;
    if (f && (f.reason || f.failed !== null)) throw R.RepoError('unavailable', messageOf(f) + ' So the journal of the task can\'t be read, and nothing was done.', { paths: [] });
    var j = await ws._repo(key).journal(id);
    if (key) j.problems = j.problems.map(function (p) { return Object.assign({}, p, { file: M.place(m, key, p.file) }); });
    return j;
  };

  // @relation(TSK-0016, scope=function)
  // @relation(SEC-0008, scope=function)
  Workspace.prototype.changeJournal = function (id, fn) { return this.own._serial(async function () {
    if (!this.model.task.has(id)) refuse('That task is no longer here, so nothing was written in its journal.');
    var folder = M.folderOf(this.model, 'task', id);
    this._usable(folder);
    try { return await this._repo(folder).changeJournal(id, fn); } catch (e) { throw this._toldOfJournal(e, folder); }
  }.bind(this.own)); };

  // As _told. A journal that can't be written says nothing of its folder: one file held by another program is not a
  // share that is only to be read, and no task is held back by a journal (Gate D). The write of a task tells that.
  // @relation(TSK-0018, scope=function)
  Workspace.prototype._toldOfJournal = function (e, folder) {
    var f = folder ? this._folder(folder) : null, was = f ? f.refused : false, told = this._told(e, folder, []);
    if (f) f.refused = was;
    return told;
  };

  // @relation(TSK-0012, scope=function)
  Workspace.prototype.removeJournal = function (id, folder) { return this.own._serial(async function () {
    if (typeof folder !== 'string') refuse('It was not said which folder the journal is in, so it was not removed.');
    this._usable(folder);
    try { return await this._repo(folder).removeJournal(id); } catch (e) { throw this._toldOfJournal(e, folder); } finally { this._join(); }
  }.bind(this.own)); };

  // Of every folder that is shown: Map id -> {lines, why, folder}.
  // @relation(TSK-0018, scope=function)
  Object.defineProperty(Workspace.prototype, 'unnoted', { get: function () {
    var ws = this.own, out = new Map();
    [{ key: '', repo: ws.base }].concat(ws.restricted.filter(function (f) { return !f.reason; })).forEach(function (f) {
      f.repo.unnoted.forEach(function (x, id) { if (!out.has(id) || M.folderOf(ws.model, 'task', id) === f.key) out.set(id, { lines: x.lines, why: x.why, folder: f.key }); });
    });
    return out;
  } });

  return { Workspace: Workspace, labelFor: labelFor };
});
