// The seam with ContractMgr2, checked against its code and its example when ../ContractMgr2 is there (read only).
// @relation(LNK-0002, scope=file)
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
  const m = await new cmRepo.Repo(new cmStorage.MemoryStorage(Object.assign({}, texts(), { 'tasks/calendar.ics': 'x' }))).load();
  assert.deepEqual(m.problems.filter((p) => /tasks/.test(p.file) || p.level === 'error'), []);
});
