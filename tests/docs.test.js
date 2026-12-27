// The documentation stays consistent with the project: links, index, references to requirements and tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DOCS = path.join(ROOT, 'documentation');
const read = (p) => fs.readFileSync(p, 'utf8');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const docs = fs.readdirSync(DOCS).filter((f) => f.endsWith('.md')).map((f) => path.join(DOCS, f));
const files = [...docs, ...['README.md', 'CLAUDE.md', 'PLAN.md'].map((f) => path.join(ROOT, f))];

const requirements = fs.readdirSync(path.join(ROOT, 'requirements')).map((f) => read(path.join(ROOT, 'requirements', f))).join('\n');
const uids = [...requirements.matchAll(/^UID: (\S+)/gm)].map((m) => m[1]);
const areas = [...new Set(uids.map((u) => u.split('-')[0]))].join('|');
const uat = read(path.join(ROOT, 'uat', 'uat-web-data.js'));
const uatIds = [...uat.matchAll(/id: "(WEB-[A-Z]+-\d{3})"/g)].map((m) => m[1]);
const unique = (list) => list.filter((x, i) => list.indexOf(x) !== i);

test('requirement ids and acceptance test ids are unique', () => {
  assert.ok(uids.length > 30);
  assert.deepEqual(unique(uids), []);
  assert.ok(uatIds.length > 5);
  assert.deepEqual(unique(uatIds), []);
});

test('every relative link resolves', () => {
  const broken = [];
  for (const file of files) {
    for (const [, raw] of read(file).matchAll(/\]\((<[^>]+>|[^)\s]+)\)/g)) {
      const target = raw.replace(/^<|>$/g, '');
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      const part = decodeURIComponent(target.split('#')[0]);
      if (part && !fs.existsSync(path.resolve(path.dirname(file), part))) broken.push(path.basename(file) + ' -> ' + target);
    }
  }
  assert.deepEqual(broken, []);
});

test('every document is in the index', () => {
  const index = decodeURIComponent(read(path.join(DOCS, 'README.md')));
  assert.deepEqual(docs.map((d) => path.basename(d)).filter((n) => n !== 'README.md' && !index.includes('](' + n + ')')), []);
});

test('requirements and acceptance tests named in the documents exist', () => {
  const unknown = [];
  for (const file of files) {
    const text = read(file);
    for (const [id] of text.matchAll(new RegExp('\\b(?:' + areas + ')-\\d{4}\\b', 'g'))) if (!uids.includes(id)) unknown.push(path.basename(file) + ': ' + id);
    for (const [id] of text.matchAll(/\bWEB-[A-Z]+-\d{3}\b/g)) if (!uatIds.includes(id)) unknown.push(path.basename(file) + ': ' + id);
  }
  assert.deepEqual(unknown, []);
});

test('every @relation in the sources names a requirement that exists', () => {
  const sources = ['app', 'tests', 'tools'].flatMap((d) => walk(path.join(ROOT, d))).concat(
    ['sw.js', 'serve.js', 'index.html'].map((f) => path.join(ROOT, f))).filter((f) => /\.(js|html|css)$/.test(f));
  const dangling = [];
  let found = 0;
  for (const file of sources) {
    for (const [, uid] of read(file).matchAll(/@relation\(([A-Za-z0-9_-]+)/g)) {
      found++;
      if (!uids.includes(uid)) dangling.push(path.relative(ROOT, file) + ': ' + uid);
    }
  }
  assert.ok(found > 20);
  assert.deepEqual(dangling, []);
});

// The criterion of the plan: nothing asked for is without code, and nothing asked for is without a test.
test('every requirement has code and a test', () => {
  const named = (list) => new Set(list.filter((f) => /\.(js|html|css)$/.test(f)).flatMap((f) => [...read(f).matchAll(/@relation\(([A-Za-z0-9_-]+)/g)].map((m) => m[1])));
  const code = named([...walk(path.join(ROOT, 'app')), ...walk(path.join(ROOT, 'tools')), ...['sw.js', 'serve.js', 'index.html'].map((f) => path.join(ROOT, f))]);
  const tests = named(walk(path.join(ROOT, 'tests')));
  assert.deepEqual([uids.filter((u) => !code.has(u)), uids.filter((u) => !tests.has(u))], [[], []]);
});

// StrictDoc reads the files these patterns match, and says nothing of one that matches none
test('the traceability export reads every test, tool and script', () => {
  const patterns = [.../"(\/[^"]*\.js)"/g[Symbol.matchAll](read(path.join(ROOT, 'strictdoc_config.py')))].map((m) => m[1]);
  assert.deepEqual(patterns, ['/app/**/*.js', '/tests/*.js', '/tools/*.js', '/*.js']);
  for (const d of ['tests', 'tools']) for (const f of walk(path.join(ROOT, d)).filter((x) => x.endsWith('.js'))) assert.equal(path.dirname(f), path.join(ROOT, d), 'a sub-folder needs its own pattern');
  assert.deepEqual(fs.readdirSync(path.join(ROOT, 'app')).filter((f) => f.endsWith('.js')), []);
});

test('no document is empty or left with a placeholder', () => {
  for (const file of files.filter((f) => !/(CLAUDE|PLAN)\.md$/.test(f))) {
    assert.ok(read(file).length > 400, path.basename(file));
    assert.doesNotMatch(read(file), /\bTODO\b|\bFIXME\b|lorem ipsum/, path.basename(file));
  }
});

// StrictDoc stops reading a file at two blank lines between requirements and ignores the rest of it, with no test
// failing: one blank line, and a newline at the end.
test('the requirements files have one blank line between requirements and end with a newline', () => {
  for (const f of fs.readdirSync(path.join(ROOT, 'requirements')).filter((x) => x.endsWith('.sdoc'))) {
    const text = read(path.join(ROOT, 'requirements', f));
    assert.ok(!/\n\n\n/.test(text), f + ': two blank lines in a row');
    assert.ok(text.endsWith('\n'), f + ': no newline at the end');
  }
});

// StrictDoc refuses a source file with two line markers in a row ("Consecutive LineMarkers are not allowed") and the
// export of the requirements then fails whole, with no test failing (Gate A).
test('no source has two @relation markers of scope=line on consecutive lines', () => {
  const sources = ['app', 'tests', 'tools'].flatMap((d) => walk(path.join(ROOT, d))).concat(['sw.js', 'serve.js'].map((f) => path.join(ROOT, f))).filter((f) => f.endsWith('.js'));
  const twice = [];
  for (const file of sources) {
    const lines = read(file).split('\n');
    lines.forEach((line, i) => { if (i && /@relation\([^)]*scope=line\)\s*$/.test(line) && /@relation\([^)]*scope=line\)\s*$/.test(lines[i - 1])) twice.push(path.relative(ROOT, file) + ':' + (i + 1)); });
  }
  assert.deepEqual(twice, []);
});
