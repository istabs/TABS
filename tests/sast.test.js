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
const scripts = walk('app/js').filter((f) => f.endsWith('.js')).concat('sw.js');
const code = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');

const BANNED = [/\binnerHTML\b/, /\bouterHTML\s*=/, /insertAdjacentHTML/, /document\.write/, /\beval\s*\(/, /new Function/,
  /setTimeout\s*\(\s*['"`]/, /setInterval\s*\(\s*['"`]/, /importScripts/];

test('no script writes markup or evaluates text outside ui/html.js', () => {
  assert.ok(scripts.length > 10);
  const found = [];
  for (const f of scripts.filter((x) => x !== 'app/js/ui/html.js')) for (const re of BANNED) if (re.test(code(f))) found.push(f + ' ' + re);
  assert.deepEqual(found, []);
});

test('every script parses', () => {
  const vm = require('node:vm');
  for (const f of scripts) assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f }), f);
});
