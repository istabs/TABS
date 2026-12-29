// The seam with ContractMgr2, checked against its code and its example when ../ContractMgr2 is there (read only).
// @relation(LNK-0002, scope=file)
// @relation(LNK-0004, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const io = require('../app/js/toml-io.js');
const { Repo } = require('../app/js/repo.js');
const { MemoryStorage } = require('../app/js/storage.js');
const { EXAMPLE, texts } = require('./example.js');

const CM = path.join(__dirname, '..', '..', 'ContractMgr2');
const opts = { skip: !fs.existsSync(path.join(CM, 'app/js/toml-io.js')) && '../ContractMgr2 is not here' };
const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (x instanceof RegExp ? String(x) : x)));
const walk = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(dir, rel + e.name + '/') : [rel + e.name]));

test('settings.toml and people.toml are declared exactly as ContractMgr2 declares them', opts, () => {
  const cm = require(path.join(CM, 'app/js/toml-io.js'));
  for (const kind of ['settings', 'people']) assert.deepEqual(plain(io.SCHEMAS[kind]), plain(cm.SCHEMAS[kind]), kind);
  assert.deepEqual([io.DEFAULT_TIME_ZONE, io.MAX_FILE], [cm.DEFAULT_TIME_ZONE, cm.MAX_FILE]);
});

test('both write the same text for the files they share', opts, () => {
  const cm = require(path.join(CM, 'app/js/toml-io.js'));
  for (const p of ['settings.toml', 'people.toml']) for (const dir of [EXAMPLE, path.join(CM, 'example')]) {
    const text = fs.readFileSync(path.join(dir, p), 'utf8'), a = io.parseFile(p, text), b = cm.parseFile(p, text);
    assert.deepEqual([a.problems, b.problems], [[], []]);
    assert.equal(io.serialize(a.kind, a.data), cm.serialize(b.kind, b.data));
  }
});

test('TABS opens the example of ContractMgr2 with no problem, and reads only the files they share', opts, async () => {
  const dir = path.join(CM, 'example'), files = {};
  for (const p of walk(dir)) files[p] = fs.readFileSync(path.join(dir, p), 'latin1');
  for (const p of ['settings.toml', 'people.toml']) files[p] = fs.readFileSync(path.join(dir, p), 'utf8');
  const repo = new Repo(new MemoryStorage(files)), m = await repo.load();
  assert.deepEqual(m.problems, []);
  assert.ok(m.people.length > 0);
  assert.deepEqual([...repo.files.keys()].sort(), ['people.toml', 'settings.toml']);
});

test('ContractMgr2 opens a folder that also has the tasks of TABS with no problem', opts, async () => {
  const cmRepo = require(path.join(CM, 'app/js/repo.js')), cmStorage = require(path.join(CM, 'app/js/storage.js'));
  const storage = new cmStorage.MemoryStorage(Object.assign({}, texts(), { 'tasks/calendar.ics': 'x' })), repo = new cmRepo.Repo(storage), m = await repo.load();
  const found = m.problems.filter((p) => /tasks/.test(p.file) || p.level === 'error');
  // until it knows the journals (TSK-0016) it says that it leaves their folder out, once, and goes on writing the tasks
  if (found.length) assert.deepEqual(found.map((p) => [p.file, /is a folder: the application reads no folder inside tasks\//.test(p.message)]), [['tasks/journal', true]]);
  const task = m.task.get('1'), journal = storage.files['tasks/journal/1.toml'].text;
  await repo.save([{ kind: 'task', id: '1', data: Object.assign({}, task, { title: 'Changed there' }) }]);
  assert.match(storage.files['tasks/items/1.toml'].text, /^title = "Changed there"$/m);
  assert.ok(storage.files['tasks/journal/1.toml'].text.startsWith(journal.trimEnd()), 'what the journal said stays');
});

// What "Plugging into ContractMgr2" says is to be carried over: when it changes, so does that page.
const MISSING = {
  'util.js': [], 'domain/days.js': [], 'domain/names.js': [], 'ui/html.js': [], 'ui/forms.js': [], 'ui/router.js': [],
  'ui/table.js': [], 'ui/detail-panel.js': [], 'ui/errors.js': [], 'ui/who.js': [], 'toml-io.js': ['NOTED'], 'model.js': [],
  'services/common.js': ['MESSAGES', 'uniqueName', 'count', 'given', 'lookup', 'seenOf', 'unchanged', 'blank', 'int', 'oneOf', 'personLabel', 'actorId', 'isRecord', 'needFolders', 'folderLabel']
};

test('the helpers the task code borrows: ContractMgr2 has them all but those the plugging guide names', opts, () => {
  const guide = fs.readFileSync(path.join(__dirname, '..', 'documentation', 'Plugging into ContractMgr2.md'), 'utf8');
  for (const [file, missing] of Object.entries(MISSING)) {
    const mine = require('../app/js/' + file), theirs = require(path.join(CM, 'app/js', file));
    assert.deepEqual(Object.keys(mine).filter((k) => !(k in theirs)), missing, file);
  }
  // Those of services/common.js are not added to theirs: they come in TABS's file, under another name
  const taskCommon = require(path.join(CM, 'app/js/services/task-common.js'));
  assert.deepEqual(MISSING['services/common.js'].filter((k) => !(k in taskCommon)), []);
  assert.ok(guide.includes('`services/task-common.js`'), 'the guide names the file');
  assert.ok(MISSING['toml-io.js'].every((k) => guide.includes('`' + k + '`')), 'and what toml-io.js brings');
});

test('the example of ContractMgr2 with tasks added: each application opens it with no error, TABS with no problem', opts, async () => {
  const dir = path.join(CM, 'example'), files = {};
  for (const p of walk(dir)) files[p] = fs.readFileSync(path.join(dir, p), 'utf8');
  files['tasks/items/1.toml'] = 'schema = 1\ntitle = "Sign the contract"\nlinks = ["contract:1"]\n';
  const mine = await new Repo(new MemoryStorage(Object.assign({}, files))).load();
  assert.deepEqual([mine.problems, mine.tasks.length], [[], 1]);
  const cmRepo = require(path.join(CM, 'app/js/repo.js')), cmStorage = require(path.join(CM, 'app/js/storage.js'));
  const theirs = await new cmRepo.Repo(new cmStorage.MemoryStorage(files)).load();
  assert.deepEqual(theirs.problems.filter((p) => /^tasks/.test(p.file) || p.level === 'error'), []);
});
