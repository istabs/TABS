// @relation(STO-0011, scope=file)
// @relation(STO-0014, scope=file)
// @relation(STO-0015, scope=file)
// @relation(TSK-0001, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const io = require('../app/js/toml-io.js');
const { texts } = require('./example.js');

const example = texts();
const parse = (path, text) => io.parseFile(path, text);
const errors = (r) => r.problems.filter((p) => p.level === 'error').map((p) => p.where + ' ' + p.message);
const wheres = (r) => r.problems.filter((p) => p.level === 'error').map((p) => p.where);
const warnings = (r) => r.problems.filter((p) => p.level === 'warning').map((p) => p.where + ' ' + p.message);
const PATH = 'tasks/items/9.toml';
const task = (body) => parse(PATH, 'schema = 1\n' + (/^title = /m.test(body) ? '' : 'title = "x"\n') + body);
const lists = (body) => parse('tasks/tasks.toml', 'schema = 1\n' + body);
const written = (body) => io.serialize('task', task(body).data);

test('the example uses every kind of file', () => {
  const kinds = new Set(Object.keys(example).map((p) => io.kindOf(p).kind));
  assert.deepEqual([...kinds].sort(), Object.keys(io.SCHEMAS).sort());
});

test('every example file is read without a problem and written back byte for byte', () => {
  for (const [path, text] of Object.entries(example)) {
    const r = parse(path, text);
    assert.deepEqual(r.problems, [], path);
    assert.equal(r.blocked, false);
    assert.equal(io.serialize(r.kind, r.data), text, path);
  }
});

test('reading what was written gives the same data', () => {
  for (const [path, text] of Object.entries(example)) {
    const r = parse(path, text);
    const again = parse(path, io.serialize(r.kind, r.data));
    assert.deepEqual(again.data, r.data, path);
  }
});

const HOSTILE = [
  'plain', 'with "quotes"', "it's", 'back\\slash', 'ends with a backslash\\', 'C:\\new\\table', '# not a comment', 'a = 1',
  '[[journal]]', '"""', '"""inside"""', "'''", 'ends with "', 'ends with ""', '"', '\\"', '\\u0041 literally', 'tab\there',
  'line\nbreak', 'ends with a line break\n', '\nstarts with one', '\n', '\n\n', 'windows\r\nline', 'lone\rreturn',
  'nul\u0000and\u001f\u007fcontrols\b\f', 'Ação composed', 'Ac\u0327a\u0303o decomposed', 'emoji 😀 and 中文', '  spaces  ',
  '<script>alert(1)</script>', '[[contract:ctr-2026-001|x]]', '\u2028\u2029 separators', '\ufeffbom', 'x'.repeat(5000)
];

test('any text survives exactly, in every kind of string field', () => {
  for (const s of HOSTILE) {
    const data = task('').data;
    data.title = data.notes = s;
    data.tags = [s];
    data.checklist = [{ id: '1', text: s, done: false }];
    const text = io.serialize('task', data), back = parse(PATH, text);
    assert.deepEqual(errors(back), [], JSON.stringify(s));
    assert.equal(back.data.title, s, JSON.stringify(s));
    assert.equal(back.data.notes, s);
    assert.deepEqual(back.data.tags, [s]);
    assert.equal(back.data.checklist[0].text, s);
    assert.equal(io.serialize('task', back.data), text, 'and the file is stable');
  }
});

test('composed and decomposed text stay as they were written; half of a surrogate pair becomes U+FFFD', () => {
  assert.match(written('notes = "Ac\u0327a\u0303o"\n'), /notes = "Ac\u0327a\u0303o"\n$/);
  const data = task('').data;
  data.notes = 'a\ud800b\udc00\udc00c\ud83d\ude00';
  assert.equal(parse(PATH, io.serialize('task', data)).data.notes, 'a\ufffdb\ufffd\ufffdc😀');
});

test('a file reordered and written by hand is read as the canonical one', () => {
  const handmade = ['[[reminders]]', 'at = 2027-01-05T10:00:00.7+01:00 # mine', "id = 'r3'", '[repeat]', 'unit = "weeks"', 'weekdays = ["fri", "mon", "fri"]', 'every = 2',
    '[[checklist]]', 'id = "b"', 'text = "second"', '', '[[checklist]]', 'done = false', 'text = "first"', 'id = "a"'].join('\r\n');
  const r = parse(PATH, 'due_time = 14:30:00\r\ntags = ["b", "a", "b"]\r\npriority = "none"\r\nstatus = "todo"\r\ndue = "2027-01-08"\r\ntitle = \'T\'\r\nschema = 1\r\n' + handmade + '\r\n');
  assert.deepEqual(r.problems, []);
  assert.equal(io.serialize('task', r.data), 'schema = 1\ntitle = "T"\ndue = 2027-01-08\ndue_time = "14:30"\n' +
    'repeat = { every = 2, unit = "weeks", weekdays = ["mon", "fri"] }\ntags = ["a", "b"]\n\n' +
    '[[checklist]]\nid = "b"\ntext = "second"\n\n[[checklist]]\nid = "a"\ntext = "first"\n\n[[reminders]]\nid = "r3"\nat = 2027-01-05T09:00:00Z\n');
});

// @relation(TSK-0003, scope=function)
// @relation(REC-0002, scope=function)
test('the checklist keeps the order of the person; reminders go by id, completions by moment', () => {
  const r = task('[[checklist]]\nid = "10"\ntext = "a"\n[[checklist]]\nid = "9"\ntext = "b"\ndone = true\n[[reminders]]\nid = "10"\nbefore = 0\n[[reminders]]\nid = "9"\nbefore = 5\n' +
    '[[completions]]\nat = 2027-01-02T00:00:00Z\n[[completions]]\nat = 2027-01-01T00:00:00Z\nby = "1"\ndue = 2027-01-01\n');
  assert.deepEqual(r.problems, []);
  const again = parse(PATH, io.serialize('task', r.data)).data;
  assert.deepEqual(again.checklist, [{ id: '10', text: 'a', done: false }, { id: '9', text: 'b', done: true }]);
  assert.deepEqual(again.reminders, [{ id: '9', before: 5, at: null }, { id: '10', before: 0, at: null }], 'zero minutes is not "no minutes"');
  assert.deepEqual(again.completions.map((c) => [c.at, c.by, c.due]), [['2027-01-01T00:00:00Z', '1', '2027-01-01'], ['2027-01-02T00:00:00Z', null, null]]);
});

test('the smallest task: only its title is written; defaults and empty values are left out', () => {
  const r = task('');
  assert.deepEqual(r.data, { title: 'x', list: null, status: 'todo', priority: 'none', start: null, due: null, due_time: null,
    repeat: { every: null, unit: null, weekdays: [], day: null, from: 'due', until: null }, assignee: null, tags: [], links: [], position: null, archived: false,
    created_at: null, created_by: null, updated_at: null, done_at: null, done_by: null, notes: '', checklist: [], reminders: [], completions: [], id: '9' });
  assert.equal(io.serialize('task', r.data), 'schema = 1\ntitle = "x"\n');
  assert.equal(io.serialize('task', { title: 'x' }), 'schema = 1\ntitle = "x"\n', 'a service may leave fields out');
  assert.equal(io.serialize('lists', lists('').data), 'schema = 1\n');
});

test('what can not be read: the file is reported, nothing is taken, the file is blocked', () => {
  const cases = [
    [PATH, 'schema = 1\ntitle = "unterminated\n', /not valid TOML/],
    [PATH, 'schema = 1\ntitle = "x"\nposition = 9007199254740993\n', /not valid TOML/],
    [PATH, 'schema = 1\ntitle = "x"\ndue_time = 25:00:00\n', /not valid TOML/],
    [PATH, '<<<<<<< HEAD\nschema = 1\n=======\n', /not valid TOML/],
    [PATH, 'schema = 2\ntitle = "x"\n', /reads only schema = 1/],
    [PATH, 'schema = 1\n', /title is missing/],
    [PATH, 'schema = 1\ntitle = 5\n', /title is 5, not text/],
    [PATH, 'schema = 1\ntitle = "x"\n[[checklist]]\nid = "1"\ntext = "a"\n[checklist]\n', /not valid TOML/],
    [PATH, 'schema = 1\nnotes = "' + 'x'.repeat(io.MAX_FILE) + '"\n', /larger than 5 MB/],
    ['tasks/items/9 (conflicted copy).toml', 'schema = 1\ntitle = "x"\n', /not an id/],
    ['tasks/items/A9.toml', 'schema = 1\ntitle = "x"\n', /not an id/],
    ['tasks/notes.txt', 'x', /not a file of the application/],
  ];
  for (const [path, text, message] of cases) {
    const r = parse(path, text);
    assert.equal(r.data, null, path + ' ' + text.slice(0, 40));
    assert.equal(r.blocked, true);
    assert.match(errors(r).join('\n'), message);
  }
});

test('an impossible day is refused wherever it is a date, and is plain text in strings and comments', () => {
  for (const text of ['due = 2027-02-29\n', 'created_at = 2027-02-30T10:00:00Z\n', 'repeat = { every = 1, unit = "days", until = 2027-04-31 }\n',
    '[[completions]]\nat = 2027-01-01T00:00:00Z\ndue=2027-02-30 # x\n']) {
    const r = task(text);
    assert.equal(r.data, null, text);
    assert.match(errors(r).join(), /is not a day of the calendar/, text);
  }
  const fine = task('title = "2027-02-30 = 2027-02-30"\n# 2027-02-30\nnotes = """\na "" 2027-02-30\n\\\n2027-02-30 """"\ndue = 2028-02-29\n');
  assert.deepEqual(fine.problems, []);
  assert.equal(fine.data.due, '2028-02-29');
  assert.equal(fine.data.notes, 'a "" 2027-02-30\n2027-02-30 "');
  assert.deepEqual(io.impossibleDate('a = 1\n\n b = [2026-01-01, 2026-02-29]'), { line: 3, date: '2026-02-29' });
});

test('a missing schema is reported but the file is read', () => {
  const r = parse(PATH, 'title = "A"\n');
  assert.deepEqual(errors(r), ['schema is missing (schema = 1)']);
  assert.equal(r.blocked, true);
  assert.equal(r.data.title, 'A');
});

test('a value of the wrong type or format is dropped and reported; the rest of the record is kept', () => {
  const cases = [
    ['due = "2027-02-30"', 'due'], ['due = "1/2/2027"', 'due'], ['due = 2027-01-01T10:00:00Z', 'due'], ['start = 10:00:00', 'start'],
    ['due_time = "9:00"', 'due_time'], ['due_time = "24:00"', 'due_time'], ['due_time = 14:30:05', 'due_time'], ['due_time = 14:30:00.5', 'due_time'],
    ['due_time = 1430', 'due_time'], ['due_time = 2027-01-01', 'due_time'], ['due_time = ""', 'due_time'],
    ['created_at = 2027-01-01T10:00:00', 'created_at'], ['created_at = 2027-01-01', 'created_at'],
    ['position = 1.5', 'position'], ['position = "1"', 'position'], ['position = nan', 'position'], ['archived = "yes"', 'archived'],
    ['list = "A1"', 'list'], ['list = 3', 'list'], ['assignee = "' + 'a'.repeat(41) + '"', 'assignee'],
    ['tags = "a"', 'tags'], ['tags = ["a", 1]', 'tags'], ['tags = [["a"]]', 'tags'], ['links = { a = 1 }', 'links'],
    ['status = "Todo"', 'status'], ['priority = "highest"', 'priority'], ['priority = ""', 'priority'], ['bogus = 1', 'bogus'],
  ];
  for (const [line, field] of cases) {
    const r = task('notes = "kept"\n' + line + '\n');
    assert.equal(r.blocked, true, line);
    assert.equal(r.data.notes, 'kept', line);
    assert.deepEqual(wheres(r), [field], line);
    if (field !== 'bogus') assert.deepEqual(r.data[field], io.emptyOf(io.SCHEMAS.task.top.find((f) => f.name === field)), line);
  }
});

// @relation(REC-0001, scope=function)
test('a repetition with anything wrong in it is left out whole, and the message says where', () => {
  const empty = io.emptyOf(io.SCHEMAS.task.top.find((f) => f.name === 'repeat'));
  const cases = [
    ['5', 'repeat'], ['[]', 'repeat'], ['{}', 'repeat.every repeat.unit'], ['{ every = 1 }', 'repeat.unit'], ['{ unit = "days" }', 'repeat.every'],
    ['{ every = 0, unit = "days" }', 'repeat.every'], ['{ every = -1, unit = "days" }', 'repeat.every'], ['{ every = 1000, unit = "days" }', 'repeat.every'],
    ['{ every = 1.5, unit = "days" }', 'repeat.every'], ['{ every = 1, unit = "week" }', 'repeat.unit'], ['{ every = 1, unit = "weeks", weekdays = ["Mon"] }', 'repeat.weekdays'],
    ['{ every = 1, unit = "weeks", weekdays = "mon" }', 'repeat.weekdays'], ['{ every = 1, unit = "months", day = 0 }', 'repeat.day'], ['{ every = 1, unit = "months", day = 32 }', 'repeat.day'],
    ['{ every = 1, unit = "days", from = "start" }', 'repeat.from'], ['{ every = 1, unit = "days", until = "soon" }', 'repeat.until'], ['{ every = 1, unit = "days", constructor = 1 }', 'repeat.constructor'],
  ];
  for (const [value, where] of cases) {
    const r = task('due = 2027-01-01\nrepeat = ' + value + '\n');
    assert.equal(wheres(r).join(' '), where, value);
    assert.deepEqual(r.data.repeat, empty, value);
    assert.equal(r.data.due, '2027-01-01');
    assert.equal(r.blocked, true);
  }
  assert.match(errors(task('repeat = { every = 0, unit = "days" }\n')).join(), /repeat\.every is 0, not a whole number from 1 to 999/);
  for (const every of [1, 999]) assert.equal(task('repeat = { every = ' + every + ', unit = "years", day = 31 }\n').data.repeat.every, every);
});

test('an entry that lacks what it needs is left out and reported; a repeated id too', () => {
  const r = task('[[checklist]]\nid = "1"\n[[checklist]]\ntext = "no id"\n[[checklist]]\nid = "2"\ntext = "kept"\n[[checklist]]\nid = "2"\ntext = "again"\n' +
    '[[reminders]]\nid = "1"\nbefore = -1\n[[reminders]]\nid = "2"\nbefore = 525601\n[[reminders]]\nid = "3"\nbefore = 525600\n[[completions]]\nby = "1"\n');
  assert.deepEqual(r.data.checklist.map((c) => c.text), ['kept']);
  assert.deepEqual(r.data.reminders.map((x) => x.before), [null, null, 525600]);
  assert.deepEqual(r.data.completions, []);
  assert.deepEqual(wheres(r), ['checklist[id 1].text', 'checklist[#2].id', 'checklist[id 2]', 'reminders[id 1].before', 'reminders[id 2].before', 'completions[#1].at']);
  assert.equal(task('checklist = 5\n').data.checklist.length, 0);
  assert.deepEqual(wheres(task('checklist = [1]\n')), ['checklist[#1]']);
});

// @relation(LST-0001, scope=function)
// @relation(ALR-0002, scope=function)
test('the lists and the defaults of the alerts', () => {
  const r = lists('remind_at = "08:30"\nremind_before = 0\n[[lists]]\nid = "1"\nname = "A"\ncolour = "teal"\nposition = -5\narchived = true\n[[lists]]\nid = "2"\nname = "B"\n');
  assert.deepEqual(r.problems, []);
  assert.deepEqual([r.data.remind_at, r.data.remind_before], ['08:30', 0]);
  assert.deepEqual(r.data.lists, [{ id: '1', name: 'A', colour: 'teal', position: -5, archived: true, created_at: null }, { id: '2', name: 'B', colour: 'grey', position: null, archived: false, created_at: null }]);
  assert.deepEqual(wheres(lists('remind_at = "9h"\nremind_before = -1\n[[lists]]\nid = "1"\nname = "A"\ncolour = "#ff0000"\n')), ['remind_at', 'remind_before', 'lists[id 1].colour']);
});

test('tables of checked keys refuse anything else, without polluting objects', () => {
  const s = parse('settings.toml', 'schema = 1\n[counters]\n2026 = 3\n26 = 1\n2025 = -1\n__proto__ = 5\n[roles]\n1 = "admin"\nA = "editor"\n2 = "boss"\n"__proto__" = "admin"\n');
  assert.deepEqual({ ...s.data.counters }, { 2026: 3 });
  assert.deepEqual({ ...s.data.roles }, { 1: 'admin' });
  assert.equal(Object.getPrototypeOf(s.data.roles), null, 'keys come from the file: no inherited ones');
  assert.equal(s.data.roles.constructor, undefined);
  assert.equal({}.admin, undefined);
  assert.equal(errors(s).length, 6);
});

test('keys named like JavaScript object members are unknown keys like any other', () => {
  for (const name of ['constructor', 'valueOf', 'toString', 'hasOwnProperty', '__proto__']) {
    assert.deepEqual(wheres(task(name + ' = "x"\n')), [name], name);
    assert.deepEqual(wheres(task('[[checklist]]\nid = "1"\ntext = "a"\n' + name + ' = "x"\n')), ['checklist[id 1].' + name], name);
  }
  assert.deepEqual(parse('people.toml', 'schema = 1\n[[people]]\nid = "constructor"\nref = "A"\n').problems, []);
});

// @relation(TSK-0002, scope=function)
test('the rule of each field is a warning and the value is kept: maximum length and blank, at the limit and over', () => {
  let checked = 0;
  for (const [kind, schema] of Object.entries(io.SCHEMAS)) {
    const groups = [{ fields: schema.top || [], array: null }].concat((schema.arrays || []).map((a) => ({ fields: a.fields, array: a.name })));
    for (const { fields, array } of groups) {
      const sample = { id: '"1"', str: '"x"', datetime: '2026-01-01T00:00:00Z' };
      const read = (name, value) => parse(schema.path.replace('<id>', '9'), 'schema = 1\n' + (array && kind === 'task' ? 'title = "x"\n' : '') + (array ? '[[' + array + ']]\n' : '') +
        fields.filter((f) => f.required && f.name !== name).map((f) => f.name + ' = ' + sample[f.type] + '\n').join('') + name + ' = ' + value + '\n');
      for (const f of fields.filter((x) => x.max || x.nonblank)) {
        const list = f.type === 'strs', value = (s) => (list ? '["' + s + '"]' : '"' + s + '"'), at = (array ? array + '[id 1].' : '') + f.name + (list ? '[1]' : '');
        assert.deepEqual(read(f.name, value('é'.repeat(f.max))).problems, [], kind + ' ' + at + ' at the maximum');
        const over = read(f.name, value('😀'.repeat(f.max + 1)));
        assert.deepEqual(warnings(over), [at + ' is longer than ' + f.max + ' characters']);
        assert.equal(over.blocked, false);
        if (f.nonblank) assert.deepEqual(warnings(read(f.name, value(' \\t '))), [at + ' is blank'], kind);
        checked++;
      }
    }
  }
  assert.equal(checked, 11, 'every field with a rule');
});

// @relation(LNK-0001, scope=function)
test('a link is kind:id; another text is a warning and is kept', () => {
  assert.deepEqual(task('links = ["contract:12", "task:n0mbx2k4w1a7f3q", "person:a-b"]\n').problems, []);
  for (const bad of ['', 'contract', 'contract:', ':12', 'Contract:12', 'contract:A1', 'contract:12 ', 'contract:../x', 'javascript:alert(1)', 'contract:' + 'a'.repeat(41), 'x'.repeat(21) + ':1', 'contract:1\\ntask:2']) {
    const r = task('links = ["' + bad + '"]\n');
    assert.match(warnings(r).join(), /^links\[1\] is .*, not a link such as contract:12$/, bad);
    assert.equal(r.blocked, false);
    assert.equal(r.data.links.length, 1);
  }
});

test('paths, and what each file of the folder is', () => {
  assert.equal(io.pathOf('task', 'k3f9aq7z'), 'tasks/items/k3f9aq7z.toml');
  assert.equal(io.pathOf('lists'), 'tasks/tasks.toml');
  assert.throws(() => io.pathOf('task', '../x'), /Not an id/);
  assert.throws(() => io.pathOf('task'), /Not an id/);
  assert.throws(() => io.pathOf('nothing'), /Unknown kind/);
  assert.throws(() => io.serialize('nothing', {}), /Unknown kind/);
  const roles = { 'settings.toml': 'toml', 'people.toml': 'toml', 'tasks/tasks.toml': 'toml', 'tasks/items/a-1.toml': 'toml', 'tasks/items/1 (copy).toml': 'report', 'tasks/items/<id>.toml': 'report',
    'tasks/items/1.TOML': 'report', 'tasks/items/notes.txt': 'report', 'tasks/readme.md': 'report', 'tasks/calendar.ics': 'ignore', 'tasks/calendar (1).ics': 'report', 'tasks/items/.DS_Store': 'ignore',
    'tasks/.x': 'ignore', '.git/config': 'ignore', 'README.md': 'ignore', 'backup/settings.toml': 'ignore', 'backup/tasks/tasks.toml': 'ignore',
    'suppliers.toml': 'ignore', 'scopes (1).toml': 'ignore', 'contracts/1.toml': 'ignore', 'random.toml': 'ignore', 'peoples.toml': 'ignore', '': 'ignore' };
  for (const [path, role] of Object.entries(roles)) assert.equal(io.roleOf(path), role, path);
});

// @relation(STO-0028, scope=function)
// @relation(STO-0029, scope=function)
test('a file reported from its path alone; a copy names the file it copies', () => {
  const copies = {
    "people (Ana's conflicted copy 2026-12-20).toml": 'people.toml', 'people-DESKTOP-7QK.toml': 'people.toml', 'settings (1).toml': 'settings.toml',
    'people.sync-conflict-20261220-101500-ABCDEFG.toml': 'people.toml', 'settings 2.toml': 'settings.toml', 'People.toml': 'people.toml', 'SETTINGS.Toml': 'settings.toml',
    'tasks/tasks (1).toml': 'tasks/tasks.toml', 'tasks/Tasks.toml': 'tasks/tasks.toml', 'tasks/tasks-MAC.toml': 'tasks/tasks.toml',
  };
  for (const [name, original] of Object.entries(copies)) {
    assert.equal(io.roleOf(name), 'report', name);
    const r = io.pathFile(name);
    assert.deepEqual([r.blocked, r.data, r.problems.length, r.problems[0].level], [true, null, 1, 'error'], name);
    assert.ok(r.problems[0].message.startsWith('looks like a copy of ' + original + ', '), r.problems[0].message);
    assert.deepEqual(io.parseFile(name, 'schema = 1\n'), r, 'parseFile gives the same');
  }
  assert.match(io.pathFile('tasks/items/signed.pdf').problems[0].message, /^is not a file of the application and is not read/);
  assert.match(io.pathFile('tasks/items/12 (conflicted copy).toml').problems[0].message, /^has a name that is not an id/);
  assert.equal(io.pathFile('tasks/items/12 (conflicted copy).toml').kind, 'task');
});

// @relation(STO-0025, scope=function)
test('a file the storage could not read is an error that names it and gives the reason; nothing of it is taken', () => {
  for (const path of ['people.toml', 'tasks/items/1.toml']) {
    const r = io.unreadableFile(path, 'The requested file could not be read');
    assert.deepEqual([r.path, r.kind, r.data, r.blocked, r.problems.length], [path, io.kindOf(path).kind, null, true, 1]);
    assert.match(r.problems[0].message, /^could not be read \(The requested file could not be read\): another program/);
  }
  assert.match(io.unreadableFile('people.toml', '').problems[0].message, /^could not be read: another program/);
});

// @relation(STO-0026, scope=function)
test('the size of a text is counted in UTF-8 bytes: at the limit it fits, one byte over it does not', () => {
  assert.equal(io.overLimit(''), false);
  assert.equal(io.overLimit('a'.repeat(io.MAX_FILE)), false);
  assert.equal(io.overLimit('a'.repeat(io.MAX_FILE + 1)), true);
  assert.equal(io.overLimit('é'.repeat(io.MAX_FILE / 2)), false);
  assert.equal(io.overLimit('é'.repeat(io.MAX_FILE / 2) + 'a'), true);
  assert.equal(io.overLimit('😀'.repeat(io.MAX_FILE / 4)), false);
  assert.equal(io.overLimit('😀'.repeat(io.MAX_FILE / 4) + 'a'), true);
});

test('a text ending in a carriage return or a line break keeps it, also for a standard TOML reader', () => {
  for (const s of ['a\nb\r', '\n\r', 'x\r\n\r', 'a\r', '\r\n', 'abc\n', 'two\nlines']) {
    const data = task('').data;
    data.notes = s;
    const text = io.serialize('task', data);
    assert.equal(parse(PATH, text).data.notes, s, JSON.stringify(s));
    assert.equal(require('../vendor/smol-toml/smol-toml.js').parse(text).notes, s);
  }
});

test('an empty required text is written, so the record is not lost on the next save', () => {
  for (const [kind, path, text] of [['task', PATH, 'schema = 1\ntitle = ""\n[[checklist]]\nid = "1"\ntext = ""\n'], ['lists', 'tasks/tasks.toml', 'schema = 1\n[[lists]]\nid = "1"\nname = ""\n'],
    ['people', 'people.toml', 'schema = 1\n[[people]]\nid = "1"\nref = ""\n']]) {
    const r = parse(path, text), again = parse(path, io.serialize(kind, r.data));
    assert.equal(r.blocked, false, path);
    assert.deepEqual(again.data, r.data, path);
  }
});

// Everything the writer accepts is read back: a value it would write and the reader refuse would block the file.
test('the writer refuses what could not be read back, and a value that would write TOML of its own', () => {
  const bad = [
    [{ title: null }, /title is required/], [{ title: undefined }, /title is required/],
    [{ due: '2027-01-01\n[[checklist]]\nid = "9"' }, /due is not a day/], [{ due: '2027-02-30' }, /due is not a day/],
    [{ due_time: '14:30"\nx = "1' }, /due_time is not a time/], [{ due_time: '24:00' }, /due_time is not a time/], [{ due_time: 14 }, /due_time is not a time/],
    [{ created_at: '2027-01-01T00:00:00Z\nnotes = "x"' }, /created_at is not a moment/], [{ created_at: '2027-01-01T00:00:00+01:00' }, /created_at is not a moment/],
    [{ position: '1\nx = 2' }, /position is not a whole number/], [{ position: 1.5 }, /position is not/], [{ position: NaN }, /position is not/], [{ position: 2 ** 60 }, /position is not/],
    [{ archived: 'yes' }, /archived is not yes or no/], [{ list: 'a" = 1' }, /list is not an id/], [{ status: 'started' }, /status is not one of todo, doing/],
    [{ tags: 'a' }, /tags is not a list of texts/], [{ tags: [1] }, /tags is not a list of texts/],
    [{ repeat: { every: 0, unit: 'days' } }, /repeat\.every is not a whole number from 1/], [{ repeat: { every: 1 } }, /repeat\.unit is required/],
    [{ repeat: { every: 1, unit: 'weeks', weekdays: ['monday'] } }, /repeat\.weekdays is not a list of texts among mon/],
    [{ checklist: [{ id: '1', text: null }] }, /checklist\[id 1\]\.text is required/], [{ checklist: [{ text: 'x' }] }, /checklist\[#1\]\.id is required/],
    [{ reminders: [{ id: '1', before: -1 }] }, /reminders\[id 1\]\.before is not/], [{ completions: [{ at: null }] }, /completions\[#1\]\.at is required/],
  ];
  for (const [data, message] of bad) assert.throws(() => io.serialize('task', Object.assign({ title: 'x' }, data)), message, JSON.stringify(data));
  const map = (o) => Object.assign(Object.create(null), o);
  assert.throws(() => io.serialize('settings', { counters: map({ 2026: '3\n[roles]\n5 = "admin"' }) }), /counters\.2026 is not a whole number/);
  assert.equal(io.serialize('settings', { counters: map({ 2026: 0 }) }), 'schema = 1\n\n[counters]\n2026 = 0\n');
  assert.throws(() => io.serialize('settings', { roles: map({ 1: 'boss' }) }), /roles\.1 is not one of admin/);
});

test('a position holds any safe whole number, and zero', () => {
  for (const n of [0, 1, -1, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER]) assert.equal(parse(PATH, io.serialize('task', { title: 'x', position: n })).data.position, n);
  assert.ok(Object.is(task('position = -0\n').data.position, 0));
});

test('long lists of tags are read and written in linear time', () => {
  const started = Date.now();
  const r = task('tags = [' + Array.from({ length: 100000 }, (_, i) => '"a' + i + '"').join(', ') + ', "a5"]\n');
  assert.equal(r.data.tags.length, 100000);
  io.serialize('task', r.data);
  assert.ok(Date.now() - started < 3000, 'took ' + (Date.now() - started) + ' ms');
});

// a failed first write, or a synchronisation client caught half-way, can leave an empty file
// @relation(STO-0038, scope=function)
test('an empty file (no byte, or only blanks and comments) is an error and is left out whole: it is no record', () => {
  for (const path of [PATH, 'settings.toml', 'people.toml', 'tasks/tasks.toml']) {
    for (const text of ['', '\n', '  \r\n\t', '# a comment\n', '\ufeff']) {
      const r = parse(path, text);
      assert.equal(r.data, null, path + ' ' + JSON.stringify(text));
      assert.equal(r.blocked, true);
      assert.match(errors(r).join(), /^ is empty: a save interrupted/);
    }
  }
});
