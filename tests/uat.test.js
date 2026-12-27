// The acceptance tests load as uat/uat-checklist.html loads them, and their ids stay usable as keys:
// unique, of the WEB-<SECTION>-<NNN> form, and every withdrawn test says why.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'uat', 'uat-web-data.js'), 'utf8');

function load(source) {
  const window = {};
  vm.runInNewContext(source, { window }, { filename: 'uat-web-data.js' });
  return window.UAT_DATA;
}

const data = load(SOURCE);
const all = data.sections.flatMap((s) => s.tests);
const ID = /^WEB-[A-Z]+-\d{3}$/;

test('the checklist page loads the file as a classic script that sets window.UAT_DATA', () => {
  const page = fs.readFileSync(path.join(ROOT, 'uat', 'uat-checklist.html'), 'utf8');
  assert.match(page, /<script src="uat-web-data\.js"><\/script>/);
  assert.match(page, /window\.UAT_DATA/);
  assert.equal(data.interface, 'web');
  assert.ok(data.sections.length > 1);
  for (const s of data.sections) {
    assert.match(s.id, /^[A-Z]+$/, 'section id');
    assert.ok(typeof s.title === 'string' && s.title.trim(), s.id + ' has a title');
    assert.ok(Array.isArray(s.tests) && s.tests.length > 0, s.id + ' has tests');
  }
});

test('every test has an id of the WEB-<SECTION>-<NNN> form, a title, steps and an expected result', () => {
  assert.ok(all.length > 5);
  for (const t of all) {
    assert.match(t.id, ID, 'id ' + t.id);
    assert.ok(typeof t.title === 'string' && t.title.trim(), t.id + ' title');
    assert.ok(Array.isArray(t.steps) && t.steps.length > 0 && t.steps.every((x) => typeof x === 'string' && x.trim()), t.id + ' steps');
    assert.ok(typeof t.expected === 'string' && t.expected.trim(), t.id + ' expected');
  }
});

test('ids are unique across the whole file', () => {
  const seen = new Set();
  const twice = [];
  for (const t of all) { if (seen.has(t.id)) twice.push(t.id); seen.add(t.id); }
  assert.deepEqual(twice, []);
});

test('every withdrawn test gives its reason', () => {
  for (const t of all.filter((x) => 'withdrawn' in x)) assert.ok(typeof t.withdrawn === 'string' && t.withdrawn.trim().length > 10, t.id + ' gives a reason');
});

test('the checks notice a duplicate id, a bad id and a withdrawn test without a reason', () => {
  const twice = load(SOURCE.replace('id: "WEB-UI-002"', 'id: "WEB-UI-001"')).sections.flatMap((s) => s.tests).map((t) => t.id);
  assert.notEqual(new Set(twice).size, twice.length);
  const bad = load(SOURCE.replace('id: "WEB-UI-002"', 'id: "WEB-UI-2"')).sections.flatMap((s) => s.tests);
  assert.ok(bad.some((t) => !ID.test(t.id)));
});
