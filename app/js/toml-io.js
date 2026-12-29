/*
 * The files of the data folder: what each holds (SCHEMAS, declared once), reading them (smol-toml, then checks of
 * type and format) and writing them in one canonical layout (our own serializer). The rules that involve several
 * fields or several records are in model.js. Documented in documentation/Data Format.md (a test keeps the two equal).
 *
 * Reading returns {kind, path, id, data, problems, blocked}. A problem is {level, file, where, message}:
 *   error   - something was not understood and is not in `data` (a field, an entry, or the whole file). The file is
 *             `blocked`: the application must not write it until it is fixed, or the part not understood would be lost.
 *   warning - a rule of a single field is broken (too long, blank, not a link). The value is kept as written.
 */
// @relation(STO-0011, scope=file)
// @relation(STO-0014, scope=file)
(function (root, factory) {
  var api = factory(
    typeof TOML !== 'undefined' ? TOML : require('../../vendor/smol-toml/smol-toml.js'),
    typeof module === 'object' && module.exports ? require('./util.js') : root.TABS.util);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (root.TABS = root.TABS || {}).tomlIo = api;
})(typeof self !== 'undefined' ? self : globalThis, function (T, U) {
  'use strict';

  var MAX_FILE = 5 * 1024 * 1024; // UTF-8 bytes, as the file has on disk

  // @relation(STO-0014, scope=function)
  // @relation(STO-0026, scope=function)
  // The size of the text in UTF-8 without encoding it; stops counting past the limit.
  function overLimit(text) {
    if (text.length > MAX_FILE) return true;
    if (text.length * 3 <= MAX_FILE) return false;
    var bytes = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 0x80) bytes += 1;
      else if (c < 0x800) bytes += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length) {
        var d = text.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) { bytes += 4; i++; } else bytes += 3;
      } else bytes += 3; // a lone surrogate becomes U+FFFD, 3 bytes
      if (bytes > MAX_FILE) return true;
    }
    return false;
  }
  var SCHEMA = 1;

  var ROLES = ['admin', 'editor', 'viewer'];
  var STATUSES = ['todo', 'doing', 'waiting', 'done'];
  var PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent'];
  var COLOURS = ['grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
  var UNITS = ['days', 'weeks', 'months', 'years'];
  var WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  var MOST = Number.MAX_SAFE_INTEGER;
  // What a line of a journal says was changed: the fields of a task, and what is more than one field (JOURNAL)
  // @relation(TSK-0017, scope=line)
  var NOTED = ['title', 'list', 'status', 'priority', 'start', 'due', 'due_time', 'repeat', 'assignee', 'tags', 'links', 'archived', 'notes',
    'checklist', 'ticked', 'unticked', 'reminders', 'completed', 'undone', 'folder'];
  var LINK = /^[a-z]{1,20}:[a-z0-9][a-z0-9-]{0,39}$/; // kind:id (LNK-0001)

  /* ---------------------------------- schemas ---------------------------------- */

  // settings and people are ContractMgr2's files, declared exactly as it declares them; what TABS adds is under tasks/
  // (LNK-0002).

  function f(name, type, opts) {
    var field = { name: name, type: type };
    for (var k in opts || {}) field[k] = opts[k];
    return field;
  }
  var str = function (name, opts) { return f(name, 'str', opts); };
  var DEFAULT_TIME_ZONE = 'Europe/Lisbon'; // as ContractMgr2 (STO-0016)
  var id = f('id', 'id', { required: true });
  var created = f('created_at', 'datetime');

  var MINUTES = { lo: 0, hi: 525600 }; // before the due moment: at most a year of 365 days

  var SCHEMAS = {
    settings: {
      path: 'settings.toml',
      top: [str('organisation', { max: 200 }), str('time_zone', { max: 64 })],
      maps: [
        { name: 'counters', keys: /^\d{4}$/, value: f('last', 'int', { lo: 0, hi: 2147483647 }) },
        { name: 'roles', keys: U.ID, value: f('role', 'enum', { values: ROLES }) }
      ]
    },
    people: {
      path: 'people.toml',
      arrays: [
        { name: 'titles', fields: [id, str('name', { required: true, max: 50, nonblank: true })] },
        { name: 'people', fields: [id, str('ref', { required: true, max: 30, nonblank: true }), str('name', { max: 200 }),
          f('title', 'id'), str('organisation', { max: 100 }), str('role', { max: 100 })] }
      ]
    },
    // The lists, and what the folder says about alerts. In memory `data.lists`.
    // @relation(LST-0001, scope=line)
    lists: {
      path: 'tasks/tasks.toml',
      top: [f('remind_at', 'time'), f('remind_before', 'int', MINUTES)], // @relation(ALR-0002, scope=line)
      arrays: [{ name: 'lists', fields: [id, str('name', { required: true, max: 100, nonblank: true }),
        f('colour', 'enum', { values: COLOURS, def: 'grey' }), f('position', 'int', { lo: -MOST, hi: MOST }), f('archived', 'bool'), created] }]
    },
    // @relation(TSK-0001, scope=line)
    task: {
      path: 'tasks/items/<id>.toml',
      top: [str('title', { required: true, max: 300, nonblank: true }), f('list', 'id'),
        f('status', 'enum', { values: STATUSES, def: 'todo' }), f('priority', 'enum', { values: PRIORITIES, def: 'none' }),
        f('start', 'date'), f('due', 'date'), f('due_time', 'time'),
        // @relation(REC-0001, scope=line)
        f('repeat', 'inline', { fields: [f('every', 'int', { required: true, lo: 1, hi: 999 }), f('unit', 'enum', { required: true, values: UNITS }),
          f('weekdays', 'strs', { values: WEEKDAYS }), f('day', 'int', { lo: 1, hi: 31 }),
          f('from', 'enum', { values: ['due', 'done'], def: 'due' }), f('until', 'date')] }),
        f('assignee', 'id'), f('tags', 'strs', { max: 50, nonblank: true }),
        f('links', 'strs', { pattern: LINK, like: 'a link such as contract:12' }), // @relation(LNK-0001, scope=line)
        f('position', 'int', { lo: -MOST, hi: MOST }), f('archived', 'bool'),
        // No moment of the last change is kept: a line that every save rewrites makes two people's changes to one task
        // collide in a git merge, whatever they changed (Gate A).
        // @relation(TSK-0005, scope=line)
        created, f('created_by', 'id'), f('done_at', 'datetime'), f('done_by', 'id'), str('notes')],
      arrays: [
        // the order of a checklist is the order in which it was written: the person's own
        // @relation(TSK-0003, scope=line)
        { name: 'checklist', sort: asWritten, fields: [id, str('text', { required: true, max: 300, nonblank: true }), f('done', 'bool')] },
        // @relation(ALR-0001, scope=line)
        { name: 'reminders', fields: [id, f('before', 'int', MINUTES), f('at', 'datetime')] },
        // @relation(REC-0002, scope=line)
        { name: 'completions', sort: byMoment, fields: [f('at', 'datetime', { required: true }), f('by', 'id'), f('due', 'date')] }
      ]
    },
    // What happened to a task, in a file of its own, so that the task's file keeps to what the task is: what people
    // wrote, and the changes, which the application notes. Not read with the folder (roleOf). An entry says who
    // corrected it last as it says who wrote it: an administrator may correct that of another person.
    // @relation(TSK-0016, scope=line)
    journal: {
      path: 'tasks/journal/<id>.toml',
      arrays: [
        { name: 'entries', sort: byTime, fields: [id, f('at', 'datetime', { required: true }), f('by', 'id'), str('by_name', { max: 200 }),
          str('text', { required: true, max: 5000, nonblank: true }), f('edited_at', 'datetime'), f('edited_by', 'id'), str('edited_by_name', { max: 200 })] },
        { name: 'changes', sort: byAt, fields: [f('at', 'datetime', { required: true }), f('by', 'id'), str('by_name', { max: 200 }),
          f('field', 'enum', { required: true, values: NOTED }), str('from', { max: 300 }), str('to', { max: 300 })] }
      ]
    }
  };

  // Arrays of tables are written sorted, so that the same content always gives the same file.
  function by(field) {
    return function (a, b) {
      var x = a[field] || '', y = b[field] || '';
      return x < y ? -1 : x > y ? 1 : U.compareIds(a.id, b.id);
    };
  }
  function asWritten() { return 0; } // sort() is stable
  // completions have no id: by moment, then by the due date they had, then by who
  function byMoment(a, b) {
    var x = [a.at, a.due || '', a.by || ''], y = [b.at, b.due || '', b.by || ''];
    for (var i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
    return 0;
  }
  // the changes of one second stay in the order they were noted: sort() is stable
  function byAt(a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }
  function byTime(a, b) { return byAt(a, b) || U.compareIds(a.id, b.id); }
  function byIdField(a, b) { return U.compareIds(a.id, b.id); }

  /* ---------------------------------- reading ---------------------------------- */

  var FAIL = { fail: true };
  function isTable(v) { return v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date); }
  function show(v) {
    var s = v instanceof Date ? v.toISOString() : typeof v === 'string' ? JSON.stringify(v) : isTable(v) ? 'a table' : Array.isArray(v) ? 'a list' : String(v);
    return s.length > 60 ? s.slice(0, 57) + '...' : s;
  }

  var EXPECT = {
    str: 'text', date: 'a date YYYY-MM-DD', datetime: 'a date and time with its zone, such as 2026-01-02T09:00:00Z',
    int: 'a whole number', bool: 'true or false', id: 'an id (lower-case letters, digits and hyphens, at most 40)',
    time: 'a time HH:MM, such as "14:30"', strs: 'a list of texts', enum: 'one of', inline: 'a table'
  };

  // A list of problems that keeps, of each file, the first MAX_PROBLEMS errors and as many warnings, and counts the rest:
  // one file of 5 MB could give half a million, and a page no browser draws (Gate A). `close` adds the entries that say
  // how many were left out; an error is never hidden by warnings, nor the other way round.
  var MAX_PROBLEMS = 100, MAX_WHERE = 120;
  // @relation(STO-0014, scope=function)
  function problemList(list) {
    var counts = new Map();
    // a list that already has the problems of the reader goes on with its counts, and says how many are left out once
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i], more = p.where === '' && /^has (\d+) more (?:error|warning)s?, not listed$/.exec(p.message);
      if (!counts.has(p.file)) counts.set(p.file, { error: 0, warning: 0 });
      counts.get(p.file)[p.level] += more ? +more[1] : 1;
      if (more) list.splice(i, 1);
    }
    return {
      add: function (level, file, where, message) {
        if (!counts.has(file)) counts.set(file, { error: 0, warning: 0 });
        // the place names a key or an id as the file gives it, which can be as long as the file
        if (where.length > MAX_WHERE) where = where.slice(0, MAX_WHERE) + '…';
        if (++counts.get(file)[level] <= MAX_PROBLEMS) list.push({ level: level, file: file, where: where, message: message });
      },
      close: function () {
        counts.forEach(function (n, file) {
          ['error', 'warning'].forEach(function (level) {
            var more = n[level] - MAX_PROBLEMS;
            if (more > 0) list.push({ level: level, file: file, where: '', message: 'has ' + more + ' more ' + level + (more === 1 ? '' : 's') + ', not listed' });
          });
        });
      }
    };
  }

  // The value of `field` read from `v`, or FAIL. A string is exactly what TOML says it is: nothing is trimmed.
  function readValue(field, v) {
    switch (field.type) {
      case 'str':
        return typeof v === 'string' ? v : FAIL;
      case 'date':
        if (v instanceof Date && typeof v.isDate === 'function') {
          if (!v.isDate()) return FAIL;
          v = v.toISOString();
        }
        return typeof v === 'string' && U.isDate(v) ? v : FAIL;
      case 'datetime':
        if (v instanceof Date && typeof v.isDateTime === 'function' && (!v.isDateTime() || v.isLocal())) return FAIL;
        var instant = U.instantOf(v);
        return instant === undefined ? FAIL : instant;
      // 24 hours, "14:30"; TOML's own time (14:30:00, without seconds of its own) is read too
      case 'time':
        if (v instanceof Date && typeof v.isTime === 'function') {
          if (!v.isTime()) return FAIL;
          v = v.toISOString().replace(/:00\.000$/, '');
        }
        return U.isTime(v) ? v : FAIL;
      case 'int':
        return typeof v === 'number' && Number.isInteger(v) && v >= field.lo && v <= field.hi ? v + 0 : FAIL; // -0 is 0
      case 'bool':
        return typeof v === 'boolean' ? v : FAIL;
      case 'id':
        return U.isId(v) ? v : FAIL;
      // a list of texts, the same one kept once; with `values`, only those
      case 'strs':
        if (!Array.isArray(v) || !v.every(function (x) { return typeof x === 'string' && (!field.values || field.values.indexOf(x) >= 0); })) return FAIL;
        return Array.from(new Set(v));
      case 'enum':
        return field.values.indexOf(v) >= 0 ? v : FAIL;
    }
    throw new Error('Unknown type ' + field.type);
  }

  function emptyOf(field) {
    switch (field.type) {
      case 'str': return '';
      case 'bool': return false;
      case 'strs': return [];
      case 'enum': return field.def === undefined ? null : field.def;
      // a table that is not there is nothing (null), not a table of empty fields: `if (task.repeat)` must mean what it
      // says (Gate A)
      default: return null;
    }
  }

  function expected(field) {
    return EXPECT[field.type] + (field.type === 'enum' ? ' ' + field.values.join(', ') : field.type === 'strs' && field.values ? ' among ' + field.values.join(', ')
      : field.type === 'int' ? ' from ' + field.lo + ' to ' + field.hi : '');
  }

  var REPORTED = { reported: true };
  function readInline(field, v, report, where) {
    if (!isTable(v)) return FAIL;
    var wrong = false;
    var value = readFields(v, field.fields, function (level, at, message) { wrong = wrong || level === 'error'; report(level, at, message); }, where);
    return wrong ? REPORTED : value;
  }

  // An object with every field of `fields` read from the table `raw` (absent ones empty), or null when a required
  // field is missing or not understood. `report(level, where, message)` receives the problems.
  function readFields(raw, fields, report, where) {
    // a Set, not an object: a key named "constructor" or "toString" must not look known (security review of M1)
    var out = {}, ok = true, known = new Set();
    fields.forEach(function (field) {
      known.add(field.name);
      var v = raw[field.name], here = (where ? where + '.' : '') + field.name;
      if (v === undefined) {
        out[field.name] = emptyOf(field);
        if (field.required) {
          ok = false;
          report('error', here, 'is missing');
        }
        return;
      }
      // a table inside a field is read as a record of its own, so that what is wrong in it is said where it is; with
      // anything wrong in it, all of it is left out: half a repetition is another repetition
      var value = field.type === 'inline' ? readInline(field, v, report, here) : readValue(field, v);
      if (value === REPORTED) { out[field.name] = emptyOf(field); return; }
      if (value === FAIL) {
        out[field.name] = emptyOf(field);
        // an optional field is dropped (and the file blocked) and the rest is kept
        if (field.required) ok = false;
        report('error', here, 'is ' + show(v) + ', not ' + expected(field));
        return;
      }
      out[field.name] = value;
      checkRules(field, value, here, report);
    });
    Object.keys(raw).forEach(function (k) {
      if (known.has(k)) return;
      report('error', (where ? where + '.' : '') + k, 'is not a field of this file');
    });
    return ok ? out : null;
  }

  // The rules of one field that do not prevent reading it: reported as warnings, the value kept.
  // @relation(TSK-0002, scope=function)
  function checkRules(field, value, where, report) {
    if (field.type === 'str') {
      if (field.max && U.charLength(value) > field.max) report('warning', where, 'is longer than ' + field.max + ' characters');
      if (field.nonblank && !U.collapse(value)) report('warning', where, 'is blank');
    }
    if (field.type === 'strs') {
      value.forEach(function (x, i) {
        var at = where + '[' + (i + 1) + ']';
        if (field.max && U.charLength(x) > field.max) report('warning', at, 'is longer than ' + field.max + ' characters');
        if (field.nonblank && !U.collapse(x)) report('warning', at, 'is blank');
        if (field.pattern && !field.pattern.test(x)) report('warning', at, 'is ' + show(x) + ', not ' + field.like);
      });
    }
  }

  function one(name) { return name.replace(/ies$/, 'y').replace(/s$/, ''); } // the name of a list, of one of it

  function readDoc(raw, schema, report) {
    var data = {}, top = schema.top || [], reserved = new Set(['schema']);
    (schema.maps || []).forEach(function (m) { reserved.add(m.name); });
    (schema.arrays || []).forEach(function (a) { reserved.add(a.name); });
    var head = Object.create(null);
    Object.keys(raw).forEach(function (k) { if (!reserved.has(k)) head[k] = raw[k]; });
    var fields = readFields(head, top, report, '');
    if (!fields) return null; // a required field of the record is missing
    for (var k in fields) data[k] = fields[k];

    (schema.maps || []).forEach(function (m) {
      // free keys (a year, a person's id) go in an object without a prototype, so that roles["constructor"] is nobody's
      var out = Object.create(null);
      data[m.name] = out;
      var table = raw[m.name];
      if (table === undefined) return;
      if (!isTable(table)) { report('error', m.name, 'is not a table'); return; }
      Object.keys(table).sort(U.compareIds).forEach(function (k) {
        if (!m.keys.test(k)) { report('error', m.name + '.' + k, 'is not a valid key'); return; }
        var v = readValue(m.value, table[k]);
        if (v === FAIL) report('error', m.name + '.' + k, 'is ' + show(table[k]) + ', not ' + expected(m.value));
        else out[k] = v;
      });
    });

    (schema.arrays || []).forEach(function (a) {
      var list = raw[a.name], out = [];
      data[a.name] = out;
      if (list === undefined) return;
      if (!Array.isArray(list)) { report('error', a.name, 'is not a list of tables ([[' + a.name + ']])'); return; }
      var hasId = a.fields[0].name === 'id', seen = new Set();
      list.forEach(function (item, i) {
        var name = a.name + '[' + (hasId && isTable(item) && typeof item.id === 'string' ? 'id ' + item.id : '#' + (i + 1)) + ']';
        if (!isTable(item)) { report('error', name, 'is not a table'); return; }
        var value = readFields(item, a.fields, report, name);
        if (!value) return; // reported: missing or unreadable required field
        if (hasId) {
          if (seen.has(value.id)) { report('error', name, 'has the same id as another ' + one(a.name) + ' of this file'); return; }
          seen.add(value.id);
        }
        out.push(value);
      });
    });
    return data;
  }

  // smol-toml turns an impossible day into another one without a word (2026-02-30 becomes 2026-03-02), and keeps
  // no trace of what was written. So the text is scanned for dates outside strings and comments first: the first
  // that is not a day of the calendar, {line, date}, or null. What stands before a "=" is a key, not a date: an id such
  // as 2026-02-30 is one (Gate A).
  // @relation(STO-0014, scope=function)
  function impossibleDate(text) {
    var i = 0, n = text.length, line = 1, c;
    while (i < n) {
      c = text.charAt(i);
      if (c === '\n') { line++; i++; continue; }
      if (c === '#') { while (i < n && text.charAt(i) !== '\n') i++; continue; }
      if (c === '"' || c === "'") {
        var close = text.substr(i, 3) === c + c + c ? c + c + c : c;
        i += close.length;
        while (i < n) {
          if (c === '"' && text.charAt(i) === '\\') { if (text.charAt(i + 1) === '\n') line++; i += 2; continue; }
          if (text.substr(i, close.length) === close) {
            i += close.length;
            for (var extra = 0; close.length === 3 && extra < 2 && text.charAt(i) === c; extra++) i++; // up to two quotes end the text
            break;
          }
          if (text.charAt(i) === '\n') line++;
          i++;
        }
        continue;
      }
      if (c >= '0' && c <= '9' && !/[A-Za-z0-9_-]/.test(text.charAt(i - 1))) {
        var m = /^\d{4}-\d{2}-\d{2}/.exec(text.substr(i, 10));
        while (i < n && /[A-Za-z0-9_:.+-]/.test(text.charAt(i))) i++;
        if (m && !U.isDate(m[0])) {
          var next = i;
          while (text.charAt(next) === ' ' || text.charAt(next) === '\t') next++;
          if (text.charAt(next) !== '=') return { line: line, date: m[0] };
        }
        continue;
      }
      i++;
    }
    return null;
  }

  var TASK_FILE = /^tasks\/(items|journal)\/([^/]+)\.toml$/;
  var FOLDERS = ['tasks', 'tasks/items', 'tasks/journal']; // the folders the application reads, besides the top
  var CALENDAR = 'tasks/calendar.ics'; // the calendar the application writes when asked and never reads
  // Chrome and Edge write a file aside, as "<name>.crswap" in the same folder, and swap it in when it is complete: seen
  // by another tab or another person of a shared folder while a save is under way, it is no problem to report (Gate A)
  var SWAP = /.\.crswap$/;

  var ONLY = Object.keys(SCHEMAS).map(function (k) { return SCHEMAS[k].path; }).filter(function (p) { return p.indexOf('<id>') < 0; }); // one file each

  // What a path of the data folder holds: {kind, id} or null when the application does not use it.
  // Hidden files (.DS_Store), files in other folders and other files at the top are ignored by the loader without a
  // word: they may be ContractMgr2's (LNK-0002). A file inside tasks/ that is not one of ours, and a copy of a file of
  // ours at the top, are reported (roleOf, pathFile).
  function kindOf(path) {
    for (var kind in SCHEMAS) if (SCHEMAS[kind].path === path && ONLY.indexOf(path) >= 0) return { kind: kind, id: null };
    var m = TASK_FILE.exec(path);
    return m ? { kind: m[1] === 'items' ? 'task' : 'journal', id: m[2] } : null;
  }

  // Should the loader read `path`, and how? 'toml' (read and parsed), 'journal' (known by its name, and read only when
  // its task is shown or changed: repo.journal), 'report' (its size only: what is wrong with it
  // depends on its path alone, see pathFile) or 'ignore' (not listed, no problem).
  // @relation(STO-0028, scope=function)
  // @relation(STO-0029, scope=function)
  // @relation(LNK-0002, scope=function)
  function roleOf(path) {
    var name = path.split('/').pop();
    if (!name || name.charAt(0) === '.' || path === CALENDAR || SWAP.test(name)) return 'ignore';
    var what = kindOf(path);
    if (what) return what.id !== null && !U.isId(what.id) ? 'report' : what.kind === 'journal' ? 'journal' : 'toml';
    if (/^tasks\/((items|journal)\/)?[^/]+$/.test(path)) return 'report';
    return path.indexOf('/') < 0 && copyOf(path) ? 'report' : 'ignore';
  }

  // The file of the application that `path` looks like a copy of ("people (1).toml" -> "people.toml",
  // "tasks/tasks 2.toml" -> "tasks/tasks.toml"): a TOML file of the same folder whose name starts with that file's,
  // ignoring case, the next character not a letter ("peoples.toml" is another word); null when there is none.
  function copyOf(path) {
    var lower = path.toLowerCase();
    if (!/\.toml$/.test(lower)) return null;
    return ONLY.filter(function (p) {
      var stem = p.slice(0, -'.toml'.length);
      return lower.indexOf(stem) === 0 && lower.indexOf('/', stem.length) < 0 && !/[a-z]/.test(lower.charAt(stem.length));
    })[0] || null;
  }

  // The entry of a file the loader does not read, because what is wrong with it depends on its path alone (role
  // 'report'): a name that is not an id, a file in tasks/ that is not one of the application, or a copy of one of its
  // files, such as a synchronisation client leaves.
  // @relation(STO-0028, scope=function)
  // @relation(STO-0029, scope=function)
  function pathFile(path) {
    var what = kindOf(path), original = what ? null : copyOf(path), message;
    if (what && what.id !== null && !U.isId(what.id)) {
      // e.g. "12 (conflicted copy).toml" left by a synchronisation client
      message = 'has a name that is not an id: compare it with the ' + what.kind + ' it copies, then remove or rename it';
    } else if (original && path.toLowerCase() === original) {
      // the same name on a disk that ignores capitals: the application would write over it (Gate B)
      message = 'is ' + original + ' written with other capitals, so it is not read: rename it to ' + original.split('/').pop();
    } else if (original) {
      message = 'looks like a copy of ' + original + ', such as a synchronisation client leaves when two people change it at once, and is not read: compare it with ' + original + ', copy into that file what is missing, then remove the copy';
    } else {
      message = 'is not a file of the application and is not read: move it out of this folder';
    }
    return { kind: what ? what.kind : null, path: path, id: what ? what.id : null, data: null, blocked: true,
      problems: [{ level: 'error', file: path, where: '', message: message }] };
  }

  // The entry of a file the storage could not read (a synchronisation client or an antivirus holds it, or it changed
  // while it was read): nothing of it is known, so it is blocked and, being left out whole, unread (model.js).
  // @relation(STO-0025, scope=function)
  function unreadableFile(path, reason) {
    var what = kindOf(path);
    return { kind: what ? what.kind : null, path: path, id: what ? what.id : null, data: null, blocked: true,
      problems: [{ level: 'error', file: path, where: '', message: 'could not be read' + (reason ? ' (' + reason + ')' : '') +
        ': another program, such as a synchronisation client, may be using it. It is read again when the window gets the focus' }] };
  }

  // The entry of a file whose bytes are not UTF-8 (saved by an editor in another encoding, or not a text at all): its
  // accents can't be told, so nothing of it is read (storage.js, asText).
  // @relation(STO-0014, scope=function)
  function notTextFile(path) {
    var what = kindOf(path);
    return { kind: what ? what.kind : null, path: path, id: what ? what.id : null, data: null, blocked: true,
      problems: [{ level: 'error', file: path, where: '', message: 'is not UTF-8 text, so it is not read: open it in the editor that saved it and save it again with the encoding UTF-8' }] };
  }

  // Read one file of the data folder. `path` is relative to the folder ("tasks/items/12.toml").
  // The line of a key of more than MAX_PARTS parts, or 0. The parser makes a table of each part, so one key of a file
  // under 5 MB took more than 1 GB (M8 audit). Dots inside texts and comments are not parts of a key.
  var MAX_PARTS = 32;
  // @relation(STO-0014, scope=function)
  function tooDeep(text) {
    var parts = 0, line = 1, i = 0, n = text.length;
    while (i < n) {
      var c = text[i];
      if (c === '"' || c === "'") {
        var three = text.startsWith(c + c + c, i), end = three ? c + c + c : c;
        for (i += end.length; i < n && !text.startsWith(end, i); i++) {
          if (text[i] === '\n') { if (!three) { end = ''; break; } line++; } // a text of one line left open: the parser says so
          else if (c === '"' && text[i] === '\\') { i++; if (text[i] === '\n') line++; }
        }
        i += end.length;
        // a text of several lines may end with one or two quotes of its own
        while (three && text[i] === c) i++;
        continue;
      }
      if (c === '#') { while (i < n && text[i] !== '\n') i++; continue; }
      if (c === '\n') { line++; parts = 0; } else if (c === '=' || c === ',' || c === '{') parts = 0;
      else if (c === '.' && ++parts >= MAX_PARTS) return line;
      i++;
    }
    return 0;
  }

  // @relation(STO-0014, scope=function)
  function parseFile(path, text) {
    var what = kindOf(path), problems = [], found = problemList(problems), blocked = false;
    function report(level, where, message) {
      found.add(level, path, where, message);
      if (level === 'error') blocked = true;
    }
    if (!what || (what.id !== null && !U.isId(what.id))) return pathFile(path);
    var result = { kind: what.kind, path: path, id: what.id, data: null, problems: problems, blocked: false };
    if (typeof text !== 'string' || overLimit(text)) {
      report('error', '', 'is larger than ' + MAX_FILE / 1024 / 1024 + ' MB');
      result.blocked = true;
      return result;
    }
    // Windows line endings (git gives them when it is set to) are the file's, not part of its texts: the parser keeps
    // them inside a text of several lines, and each save would add one more carriage return. One that a person wrote is
    // in the file as \r (mq), so nothing is lost (Gate A).
    // @relation(STO-0015, scope=line)
    text = text.replace(/\r\n/g, '\n');
    // the marks git leaves where two changes meet: inside a text of several lines the file would still be valid TOML, and
    // read as if nothing had happened
    // @relation(SYN-0002, scope=line)
    // a line ends with a line feed and nothing else, as for git: `^` with the flag m would also begin one after U+2028
    // and U+2029, inside a text of one line, and refuse a file this application wrote
    var mark = /(^|\n)(<{7}|>{7})(?=[ \n]|$)/.exec(text);
    if (mark) {
      report('error', 'line ' + text.slice(0, mark.index + mark[1].length).split('\n').length, 'has the marks of a git merge that was not finished: keep what is right of both versions, remove the lines that begin with <<<<<<<, ======= and >>>>>>>, and save the file');
      result.blocked = true;
      return result;
    }
    var deep = tooDeep(text);
    if (deep) {
      report('error', 'line ' + deep, 'has a key of more than ' + MAX_PARTS + ' parts (a.b.c…), which no file of the application has');
      result.blocked = true;
      return result;
    }
    var raw;
    try { raw = T.parse(text); } catch (e) {
      report('error', e.line ? 'line ' + e.line : '', 'is not valid TOML: ' + String(e.message).split('\n')[0].replace(/^Invalid TOML document: /, ''));
      result.blocked = true;
      return result;
    }
    // nothing at all, not even its schema: a save interrupted half-way leaves such a file; it is no record (STO-0038)
    // @relation(STO-0038, scope=line)
    if (!Object.keys(raw).length) {
      report('error', '', 'is empty: a save interrupted half-way can leave such a file. Remove it, or put back its content from a copy');
      result.blocked = true;
      result.empty = true; // it is no record: it is not the task of its name (model.js, owners)
      return result;
    }
    var bad = impossibleDate(text);
    if (bad) {
      report('error', 'line ' + bad.line, 'has the date ' + bad.date + ', which is not a day of the calendar');
      result.blocked = true;
      return result;
    }
    if (raw.schema !== SCHEMA) {
      report('error', 'schema', raw.schema === undefined ? 'is missing (schema = 1)'
        : 'is ' + show(raw.schema) + ': this version of the application reads only schema = 1');
      if (raw.schema !== undefined) { result.blocked = true; return result; } // a newer format: read nothing
    }
    var data = readDoc(raw, SCHEMAS[what.kind], report);
    found.close();
    if (data && what.id !== null) data.id = what.id;
    result.data = data;
    result.blocked = blocked;
    return result;
  }

  /* ---------------------------------- writing ---------------------------------- */

  var ESC = { '\\': '\\\\', '"': '\\"', '\b': '\\b', '\t': '\\t', '\n': '\\n', '\f': '\\f', '\r': '\\r' };
  function esc(c) { return ESC[c] || '\\u' + ('000' + c.charCodeAt(0).toString(16).toUpperCase()).slice(-4); }
  // A lone half of a surrogate pair can't be written in UTF-8 nor in TOML: it becomes U+FFFD.
  // @relation(STO-0015, scope=function)
  function wellFormed(s) { return String(s).replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD'); }
  function q(s) { return '"' + wellFormed(s).replace(/[\\"\u0000-\u001f\u007f]/g, esc) + '"'; }
  // A text with line breaks: written over several lines; tabs and line feeds literal, the rest escaped. It ends with a
  // TOML line-ending backslash, which removes the line break before the closing quotes: any TOML reader then gets
  // exactly the text, whatever it ends with (a quote, a backslash, a carriage return, a line break).
  // @relation(STO-0015, scope=function)
  // A line that begins as git's marks of a merge do is written with its first character escaped, so that such a line in
  // a file is always one git (or a person) put there, not a text of the application (SYN-0002).
  // @relation(SYN-0002, scope=function)
  function mq(s) {
    return '"""\n' + wellFormed(s).replace(/[\\\u0000-\u0008\u000b-\u001f\u007f]/g, esc).replace(/"""/g, '""\\"')
      .replace(/(^|\n)([<>])(?=\2{6}(?:[ \n]|$))/g, function (all, start, c) { return start + (c === '<' ? '\\u003C' : '\\u003E'); }) + '\\\n"""';
  }
  function key(k) { return /^[A-Za-z0-9_-]+$/.test(k) ? k : q(k); }

  function isEmpty(field, v) {
    if (v === null || v === undefined || v === '' || v === false) return true;
    if (Array.isArray(v)) return v.length === 0;
    if (field.type === 'enum') return v === field.def;
    if (field.type === 'inline') return field.fields.every(function (s) { return isEmpty(s, v[s.name]); });
    return false;
  }

  // A list of texts has no order of its own: written sorted (days of the week from Monday) and without repeats, so that
  // the same content always gives the same file. Two texts that are written the same (halves of surrogate pairs, which
  // become U+FFFD) are one.
  function sortedTexts(list, values) {
    return Array.from(new Set(list.map(wellFormed))).sort(values ? function (a, b) { return values.indexOf(a) - values.indexOf(b); } : undefined);
  }

  // @relation(STO-0011, scope=function)
  function writeValue(field, v, top, where) {
    if (v === null || v === undefined) throw new Error(where + ' is required'); // reached only for a required field
    switch (field.type) {
      case 'str':
        if (typeof v !== 'string') throw new Error(where + ' is not text');
        return top && v.indexOf('\n') >= 0 ? mq(v) : q(v);
      // Days, moments and numbers are written without quotes: a value that is not one would write TOML of its own
      // (a table, another field), so it is refused. So is a number out of range: it would not be read back.
      case 'date': if (U.isDate(v)) return v; throw new Error(where + ' is not a day');
      case 'datetime': if (typeof v === 'string' && U.instantOf(v) === v) return v; /* as in memory: UTC, whole seconds */ throw new Error(where + ' is not a moment');
      case 'time': if (U.isTime(v)) return q(v); throw new Error(where + ' is not a time');
      case 'int': if (Number.isSafeInteger(v) && v >= field.lo && v <= field.hi) return String(v); throw new Error(where + ' is not a whole number from ' + field.lo + ' to ' + field.hi);
      case 'bool': if (typeof v === 'boolean') return v ? 'true' : 'false'; throw new Error(where + ' is not yes or no');
      case 'id': if (U.isId(v)) return q(v); throw new Error(where + ' is not an id');
      // a value of a fixed set, and a list of texts, are written in quotes; one outside the set would not be read back
      case 'enum': if (field.values.indexOf(v) >= 0) return q(v); throw new Error(where + ' is not one of ' + field.values.join(', '));
      case 'strs':
        if (!Array.isArray(v) || !v.every(function (x) { return typeof x === 'string' && (!field.values || field.values.indexOf(x) >= 0); })) throw new Error(where + ' is not ' + expected(field));
        return '[' + sortedTexts(v, field.values).map(q).join(', ') + ']';
      case 'inline': return inline(field.fields, v, where);
    }
    throw new Error('Unknown type ' + field.type);
  }
  // A property that is no field would be left out without a word (a misspelt name, a field of another version): the
  // writer refuses it, so that nothing a service means to save is lost in silence (Gate A).
  // @relation(STO-0026, scope=function)
  function onlyFields(obj, fields, where, also) {
    var names = new Set(also || []);
    fields.forEach(function (f) { names.add(f.name); });
    Object.keys(obj).forEach(function (k) { if (!names.has(k)) throw new Error((where ? where + '.' : '') + k + ' is not a field of this file'); });
  }

  // A required field is always written, even as "", so that a record with a blank name (kept with a warning) is read
  // again as it was instead of being dropped for a missing field (Gate A).
  function inline(fields, v, where) {
    onlyFields(v, fields, where);
    return '{ ' + fields.filter(function (s) { return s.required || !isEmpty(s, v[s.name]); })
      .map(function (s) { return s.name + ' = ' + writeValue(s, v[s.name], false, where + '.' + s.name); }).join(', ') + ' }';
  }
  function lines(fields, obj, where) {
    return fields.filter(function (field) { return field.required || !isEmpty(field, obj[field.name]); })
      .map(function (field) { return field.name + ' = ' + writeValue(field, obj[field.name], true, (where ? where + '.' : '') + field.name); });
  }

  // The canonical text of a file of `kind` holding `data` (as parseFile returns it).
  // @relation(STO-0011, scope=function)
  function serialize(kind, data) {
    var schema = SCHEMAS[kind];
    if (!schema) throw new Error('Unknown kind of file: ' + kind);
    // besides its fields: its tables and lists, and the id the reader adds from the name of a task's file
    onlyFields(data, schema.top || [], '', (schema.maps || []).concat(schema.arrays || []).map(function (x) { return x.name; }).concat(schema.path.indexOf('<id>') < 0 ? [] : ['id']));
    var blocks = [['schema = ' + SCHEMA].concat(lines(schema.top || [], data, '')).join('\n')];
    (schema.maps || []).forEach(function (m) {
      var map = data[m.name] || {};
      var keys = Object.keys(map).sort(U.compareIds);
      keys.forEach(function (k) { if (!m.keys.test(k)) throw new Error(m.name + '.' + k + ' is not a valid key'); });
      var body = keys.filter(function (k) { return !isEmpty(m.value, map[k]); })
        .map(function (k) { return key(k) + ' = ' + writeValue(m.value, map[k], false, m.name + '.' + k); });
      if (body.length) blocks.push(['[' + m.name + ']'].concat(body).join('\n'));
    });
    (schema.arrays || []).forEach(function (a) {
      var list = (data[a.name] || []).slice().sort(a.sort || (a.fields[0].name === 'id' ? byIdField : function () { return 0; }));
      var hasId = a.fields[0].name === 'id', seen = new Set();
      list.forEach(function (item, i) {
        var where = a.name + '[' + (item.id ? 'id ' + item.id : '#' + (i + 1)) + ']';
        onlyFields(item, a.fields, where);
        if (hasId && seen.has(item.id)) throw new Error(where + ' has the same id as another ' + one(a.name) + ' of this file');
        seen.add(item.id);
        blocks.push(['[[' + a.name + ']]'].concat(lines(a.fields, item, where)).join('\n'));
      });
    });
    return blocks.join('\n\n') + '\n';
  }

  // The path of a file of `kind`; `id` for a task.
  function pathOf(kind, id) {
    var schema = SCHEMAS[kind];
    if (!schema) throw new Error('Unknown kind of file: ' + kind);
    if (schema.path.indexOf('<id>') < 0) return schema.path;
    if (!U.isId(id)) throw new Error('Not an id: ' + id);
    return schema.path.replace('<id>', id);
  }

  return {
    SCHEMAS: SCHEMAS, DEFAULT_TIME_ZONE: DEFAULT_TIME_ZONE, ROLES: ROLES, STATUSES: STATUSES, PRIORITIES: PRIORITIES, COLOURS: COLOURS,
    UNITS: UNITS, WEEKDAYS: WEEKDAYS, NOTED: NOTED, LINK: LINK, FOLDERS: FOLDERS, CALENDAR: CALENDAR, MAX_FILE: MAX_FILE, impossibleDate: impossibleDate,
    parseFile: parseFile, roleOf: roleOf, serialize: serialize, pathOf: pathOf, kindOf: kindOf, emptyOf: emptyOf, pathFile: pathFile,
    unreadableFile: unreadableFile, notTextFile: notTextFile, problemList: problemList, overLimit: overLimit
  };
});
