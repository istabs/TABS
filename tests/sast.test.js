// Static security checks of the page's scripts: markup enters only through ui/html.js, and nothing evaluates text.
// The policy itself is checked in shell.test.js.
// @relation(SEC-0003, scope=file)
// @relation(SEC-0004, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(dir + '/' + e.name) : [dir + '/' + e.name]);
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
// every script the page or the worker loads, wherever it is, and every script of the application, loaded or not
const loaded = [...read('index.html').matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)].map((m) => m[1])
  .concat([...read('sw.js').matchAll(/'([^']+\.js)'/g)].map((m) => m[1]));
const LIBRARY = 'vendor/smol-toml/smol-toml.js'; // not ours: its hash is checked (shell.test.js)
const scripts = [...new Set([...walk('app'), ...walk('assets')].filter((f) => /\.m?js$/.test(f)).concat('sw.js', loaded))].filter((f) => f !== LIBRARY);
// comments too: taken out by a pattern, two texts that look like the ends of one would hide what is between them
const code = read;

const BANNED = [/innerHTML/, /outerHTML/, /insertAdjacentHTML/, /document\s*\.\s*write/, /\beval\b/, /\bFunction\s*\(/, /constructor\s*\(/, /\.\s*constructor\b/, /set(?:Timeout|Interval)\s*\(\s*['"`]/,
  /HTMLUnsafe/, /createContextualFragment/, /DOMParser/, /srcdoc/, /\bimport\s*\(/, /\[\s*(['"`])(?:inner|outer|insert|set|HTML|ev|Fun|const)[^\]]*\1\s*\+/];
// Nothing is asked of another place, nor sent (SEC-0001 also says it in the policy, which the worker does not have).
const NETWORK = [/\bfetch\s*\(|[.[]['"]?fetch\b/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/, /RTCPeer/, /\bimportScripts\b/];
const found = (list, patterns) => list.flatMap((f) => patterns.filter((re) => re.test(code(f))).map((re) => f + ' ' + re));

test('no script writes markup or evaluates text outside ui/html.js, where it is one line', () => {
  assert.ok(scripts.length > 50);
  assert.deepEqual(found(scripts.filter((x) => x !== 'app/js/ui/html.js'), BANNED), []);
  const own = code('app/js/ui/html.js');
  assert.equal((own.match(/innerHTML/g) || []).length, 1);
  assert.match(own, /element\.innerHTML = safe\.text;/);
  assert.deepEqual(BANNED.filter((re) => re.test(own.replace(/innerHTML/g, '').replace(/srcdoc/g, ''))), []);
});

// @relation(SEC-0001, scope=function)
test('no script asks the network for anything but the worker, for its own files', () => {
  assert.deepEqual(found(scripts.filter((f) => f !== 'sw.js'), NETWORK), []);
  const sw = code('sw.js');
  assert.deepEqual(NETWORK.filter((re) => re.test(sw)).map(String), [String(NETWORK[0]), String(/\bimportScripts\b/)]);
  // the word stands only for the event and for these two requests, both of files kept: a listed one, and build.js
  assert.deepEqual([...sw.matchAll(/.*\bfetch\b.*/g)].map((m) => m[0].trim()).filter((l) => !l.startsWith('//')), [
    "self.addEventListener('fetch', function (e) {",
    "return hit || fetch(fresh(req.url, 'no-cache')).then(function (res) {",
    "var res = await fetch(fresh('app/js/build.js', 'no-cache'));"
  ]);
  assert.doesNotMatch(sw, /https?:\/\//);
});

// @relation(SEC-0006, scope=function)
test('only the worker loads scripts by itself: once, files of the application that it keeps, written as they are', () => {
  const all = scripts.flatMap((f) => [...code(f).matchAll(/importScripts[^;]*;/g)].map((m) => [f, m[0]]));
  assert.equal(all.length, 1);
  assert.equal(all[0][0], 'sw.js');
  assert.match(all[0][1], /^importScripts\('[\w/.-]+'(, '[\w/.-]+')*\);$/);
  const kept = code('sw.js').split('var FILES = [')[1].split('];')[0];
  for (const [, f] of all[0][1].matchAll(/'([^']+)'/g)) assert.ok(kept.includes("'" + f + "'") && scripts.includes(f), f);
});

test('every script parses', () => {
  const vm = require('node:vm');
  for (const f of scripts) assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f }), f);
});
