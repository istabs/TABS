// documentation/Data Format.md describes every field that app/js/toml-io.js declares, and the example covers them.
// @relation(STO-0011, scope=file)
// @relation(STO-0018, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const io = require('../app/js/toml-io.js');
const gen = require('../tools/gen-example.js');
const { texts } = require('./example.js');

const doc = fs.readFileSync(path.join(__dirname, '..', 'documentation', 'Data Format.md'), 'utf8');
// the part of the document about one file: from its heading to the next of the same level
function section(schema) {
  const head = '\n## ' + schema.path.replace('<id>', '&lt;id&gt;');
  const at = doc.indexOf(head);
  return at < 0 ? null : doc.slice(at + 1).split(/\n## /)[0];
}
const flat = (fields) => fields.flatMap((f) => [f].concat(f.fields ? f.fields : []));
const fieldsOf = (schema) => flat([].concat(schema.top || [], ...(schema.arrays || []).map((a) => a.fields)));

test('every file, table and field is in its section of Data Format.md, with its limits and its values', () => {
  const missing = [];
  for (const [kind, schema] of Object.entries(io.SCHEMAS)) {
    const text = section(schema);
    if (!text) { missing.push(schema.path); continue; }
    for (const f of fieldsOf(schema)) {
      const row = text.split('\n').find((l) => l.startsWith('| `' + f.name + '` |') && (!f.max || l.includes(String(f.max))) && (f.values || []).every((v) => l.includes('`' + v + '`')) &&
        (f.type !== 'int' || f.hi > 1e6 || (l.includes(String(f.lo)) && l.includes(String(f.hi)))) && (!f.required || /\brequired\b/.test(l)));
      if (!row) missing.push(kind + '.' + f.name);
    }
    for (const m of schema.maps || []) if (!text.includes('`[' + m.name + ']`')) missing.push(kind + '.' + m.name);
    for (const a of schema.arrays || []) if (!text.includes('`[[' + a.name + ']]`')) missing.push(kind + '.[[' + a.name + ']]');
  }
  assert.deepEqual(missing, []);
});

test('no row of the document names a field that is not declared', () => {
  const unknown = [];
  for (const [kind, schema] of Object.entries(io.SCHEMAS)) {
    const known = fieldsOf(schema).map((f) => f.name);
    for (const [, name] of (section(schema) || '').matchAll(/^\| `([a-z_]+)` \|/gm)) if (!known.includes(name)) unknown.push(kind + '.' + name);
  }
  assert.deepEqual(unknown, []);
});

test('the examples of the document are read without an error', () => {
  const blocks = [...doc.matchAll(/```toml\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.ok(blocks.length >= 2);
  for (const text of blocks) {
    const path = /^# (\S+)\n/.exec(text)[1];
    assert.deepEqual(io.parseFile(path, text).problems, [], path);
  }
});

test('the example folder gives every field a value', () => {
  const files = Object.entries(texts()).map(([p, t]) => io.parseFile(p, t));
  const unused = [];
  for (const [kind, schema] of Object.entries(io.SCHEMAS)) {
    const data = files.filter((f) => f.kind === kind).map((f) => f.data);
    const used = (records, fields, where) => fields.forEach((f) => {
      const values = records.map((r) => r[f.name]);
      if (f.type === 'inline') { used(values.filter(Boolean), f.fields, where + f.name + '.'); return; }
      if (!values.some((v) => v !== null && v !== '' && v !== false && !(Array.isArray(v) && !v.length) && !(f.def && v === f.def))) unused.push(where + f.name);
      if (f.type === 'enum' && ['status', 'priority', 'unit', 'from'].includes(f.name)) f.values.forEach((v) => { if (!values.includes(v)) unused.push(where + f.name + ' ' + v); });
    });
    used(data, schema.top || [], kind + '.');
    for (const a of schema.arrays || []) used(data.flatMap((d) => d[a.name]), a.fields, kind + '.' + a.name + '.');
    for (const m of schema.maps || []) if (!data.some((d) => Object.keys(d[m.name]).length)) unused.push(kind + '.' + m.name);
  }
  assert.deepEqual(unused, []);
});

// @relation(STO-0005, scope=function)
test('app/js/example-data.js is the example as it is now (run npm run gen-example)', () => {
  assert.equal(fs.readFileSync(gen.OUT, 'utf8'), gen.build());
});

test('gen-example: a link or a file over 5 MB is refused, a hidden file and one that is no record left out', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tabs-example-'));
  try {
    fs.mkdirSync(path.join(dir, 'tasks', 'items'), { recursive: true });
    for (const f of ['.hidden', 'notes.txt', 'tasks/items/A.toml']) fs.writeFileSync(path.join(dir, f), 'secret');
    fs.writeFileSync(path.join(dir, 'people.toml'), 'schema = 1\n');
    const text = gen.build(dir);
    assert.match(text, /"people\.toml"/);
    assert.doesNotMatch(text, /secret|hidden/);
    fs.writeFileSync(path.join(dir, 'big.toml'), 'x'.repeat(io.MAX_FILE + 1));
    assert.throws(() => gen.build(dir), /over 5 MB/);
    fs.rmSync(path.join(dir, 'big.toml'));
    fs.symlinkSync('/etc/hosts', path.join(dir, 'tasks', 'items', '1.toml'));
    assert.throws(() => gen.build(dir), /is a link/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
