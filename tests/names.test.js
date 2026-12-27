// How names compare (domain/names.js), and that it is ContractMgr2's way when ../ContractMgr2 is there.
// @relation(TSK-0004, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const N = require('../app/js/domain/names.js');

const CM = path.join(__dirname, '..', '..', 'ContractMgr2', 'app', 'js', 'domain', 'names.js');

test('the order of names: accents only break ties; names that differ by case alone are equal, for the caller to order by id', () => {
  const sorted = ['', 'Ana', 'area', 'Área', 'Bruno', 'Zé'];
  assert.deepEqual(sorted.slice().reverse().sort(N.compare_lower_icu), sorted);
  assert.equal(N.compare_lower_icu('A', 'a'), 0);
  assert.notEqual(N.compare_icu('A', 'a'), 0);
});

test('upper and lower case go character by character', () => {
  assert.equal(N.upper('straße ç'), 'STRAßE Ç');
  assert.equal(N.lower('ÁÇ😀'), 'áç😀');
  assert.equal(N.name_key(undefined), '');
});

test('the same results as ContractMgr2', { skip: !fs.existsSync(CM) && '../ContractMgr2 is not here' }, () => {
  const C = require(CM);
  const samples = ['', ' ', 'Ação  Social', 'ac\u0327a\u0303o social', 'STRASSE', 'straße', 'ǅ', 'İı', 'Ωω', '\ufeffx', '\x85x\x1c', '😀', 'Zé', 'ze', 'a-b', 'a b'];
  for (let c = 0; c < 0x3000; c++) { const s = String.fromCharCode(c); assert.equal(N.name_key(s), C.name_key(s), c.toString(16)); assert.equal(N.lower(s), C.lower(s)); }
  for (const a of samples) for (const b of samples) assert.equal(N.compare_lower_icu(a, b), C.compare_lower_icu(a, b), JSON.stringify([a, b]));
});
