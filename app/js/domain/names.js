// How names are compared and put in order: the parts of ContractMgr2's domain/names.js that TABS needs, with the same
// results (tests/names.test.js compares them when ../ContractMgr2 is there), so that a person, a title, a list or a tag
// is "the same" in both applications. The orders of its original's database and of its scope tree are left out.
// @relation(TSK-0004, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./case-data.js') : root.TABS.caseData, node ? require('./days.js') : root.TABS.days);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).names = api;
})(typeof self !== 'undefined' ? self : globalThis, function (data, D) {
  'use strict';

  var int = function (s) { return parseInt(s, 36); };

  // A mapping of code points from runs of "<first>:<count>:<step>:<delta>" (base 36), into `map` as strings.
  function runs(text, map) {
    text.split(' ').forEach(function (run) {
      var p = run.split(':'), first = int(p[0]), n = int(p[1]), step = int(p[2]);
      var delta = p[3].charAt(0) === '-' ? -int(p[3].slice(1)) : int(p[3]);
      for (var i = 0; i < n; i++) map.set(first + i * step, String.fromCodePoint(first + i * step + delta));
    });
    return map;
  }
  function mapped(map, s) {
    var out = '';
    for (var ch of String(s)) {
      var to = map.get(ch.codePointAt(0));
      out += to === undefined ? ch : to;
    }
    return out;
  }

  var LOWER = runs(data.lower, new Map()), UPPER = runs(data.upper, new Map());
  function lower(s) { return mapped(LOWER, s); }
  function upper(s) { return mapped(UPPER, s); }

  // The key by which two names are the same: blanks collapsed (Python's white space), composed Unicode, upper case.
  var BLANKS = new RegExp('[' + D.SPACE + ']+');
  // @relation(TSK-0004, scope=function)
  function name_key(s) {
    return upper(String(s === null || s === undefined ? '' : s).split(BLANKS).filter(Boolean).join(' ').normalize('NFC'));
  }

  // The ICU root collation; "en" has no tailoring of its own, should an engine lack "und". Names equal for it are then
  // ordered by their code points.
  var ICU = new Intl.Collator(['und', 'en'], { usage: 'sort', sensitivity: 'variant', numeric: false, caseFirst: 'false' });
  var sign = function (n) { return n < 0 ? -1 : n > 0 ? 1 : 0; };
  function compare_icu(a, b) { a = String(a); b = String(b); return sign(ICU.compare(a, b)) || D.compare(a, b); }
  // the order of the lists: case ignored, so "Ana" and "ana" are equal and the caller orders them by id
  // @relation(TSK-0004, scope=function)
  function compare_lower_icu(a, b) { return compare_icu(lower(a), lower(b)); }

  return { lower: lower, upper: upper, name_key: name_key, compare_icu: compare_icu, compare_lower_icu: compare_lower_icu };
});
