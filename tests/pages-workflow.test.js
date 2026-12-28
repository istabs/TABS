// The GitHub Pages workflow publishes the files serve.js serves publicly, nothing else, and runs the tests first.
// From ContractMgr2's pages.test.js, stricter: the whole of what a job may do and run is compared (M8 audit).
// @relation(STO-0009, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const workflow = read('.github/workflows/pages.yml');
const lines = workflow.split('\n').filter((l) => l.trim() && !/^\s*#/.test(l));
const job = (name) => { const at = lines.indexOf('  ' + name + ':'), rest = lines.slice(at + 1), end = rest.findIndex((l) => /^ {0,2}\S/.test(l)); assert.ok(at > 0, name); return rest.slice(0, end < 0 ? undefined : end).join('\n'); };

test('the workflow copies exactly the public set of serve.js', () => {
  const served = /const PUBLIC = new Set\(\[(.*?)\]\)/.exec(read('serve.js'))[1].split(',').map((s) => s.trim().replace(/'/g, '')).sort();
  const copies = lines.filter((l) => /_site/.test(l)).map((l) => l.trim());
  assert.equal(copies.length, 5);
  assert.deepEqual([copies[0], copies[2], copies[3], copies[4]], ['mkdir _site', 'cp LICENSE _site/LICENSE.txt', 'touch _site/.nojekyll', 'path: _site']);
  // and the licence, under the name serve.js gives it (UI-0040)
  assert.match(read('serve.js'), /const ALIAS = new Map\(\[\['LICENSE\.txt', 'LICENSE'\]\]\);/);
  assert.deepEqual(/^cp -R (.*?) _site\/$/.exec(copies[1])[1].split(/\s+/).sort(), served);
  for (const f of served) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
});

test('the tests run before anything is built, and the build before it is published; only from main', () => {
  assert.deepEqual(lines.filter((l) => /^ {2}\w+:$/.test(l)).slice(-3).map((l) => l.trim()), ['test:', 'build:', 'deploy:']);
  assert.match(job('test'), /^ {6}- run: npm test$/m);
  assert.match(job('build'), /^ {4}needs: test$/m);
  assert.match(job('deploy'), /^ {4}needs: build$/m);
  assert.match(workflow, /^on:\n {2}push:\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m);
  assert.doesNotMatch(lines.join('\n'), /continue-on-error|if:|pull_request/);
});

test('no job may do more than it needs', () => {
  assert.match(workflow, /^permissions:\n {2}contents: read\n\n/m);
  const given = lines.filter((l) => /permissions|:\s*(?:read|write|read-all|write-all)\b/.test(l)).map((l) => l.trim());
  assert.deepEqual(given, ['permissions:', 'contents: read', 'permissions:', 'pages: write', 'id-token: write']);
  assert.match(job('deploy'), /permissions:\n {6}pages: write\n {6}id-token: write/);
});

test('only the official actions, each named by its commit', () => {
  const used = lines.filter((l) => /uses:/.test(l)).map((l) => /uses: (\S+)@([0-9a-f]{40}) # v\d+\.\d+\.\d+$/.exec(l));
  assert.ok(used.every(Boolean), 'by commit, with its version');
  assert.deepEqual([...new Set(used.map((m) => m[1]))].sort(), ['checkout', 'configure-pages', 'deploy-pages', 'setup-node', 'upload-pages-artifact'].map((a) => 'actions/' + a));
});

test('the ZAP plan keeps its placeholders and names no real port or folder', () => {
  const plan = read('tools/zap/baseline.yaml');
  assert.ok(plan.includes('__PORT__') && plan.includes('__REPORT_DIR__'));
  assert.doesNotMatch(plan, /localhost:\d|\/private\/|\/Users\//);
});
