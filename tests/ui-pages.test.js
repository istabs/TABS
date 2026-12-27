// The views of the shell: a page still to come, an address that is no page,
// a page the role may not open, the problems of the folder; hostile values stay text.
// @relation(STO-0014, scope=file)
// @relation(STO-0034, scope=file)
// @relation(UI-0019, scope=file)
// @relation(UI-0020, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/js/ui/pages/shell-pages.js');
const R = require('../app/js/ui/router.js');
const W = require('../app/js/ui/who.js');
const M = require('../app/js/model.js');
const { files } = require('./example.js');

const HOSTILE = '<img src=x onerror=alert(1)>"\'&';
const s = (x) => x.text;
const clean = (out) => assert.doesNotMatch(out, /<img/);
const ctx = (m, more) => Object.assign({ model: m, route: R.parse('#/'), actor: W.actor(m, null), readOnly: false, demo: false, folderName: 'data' }, more);

test('every route has a title, and a page to come says when', () => {
  for (const r of R.ROUTES) {
    assert.ok(Object.hasOwn(P.TITLES, r.name), r.name);
    const c = { route: { name: r.name } };
    assert.equal(P.placeholder.title(c), P.TITLES[r.name]);
    assert.match(s(P.placeholder.render(c)), new RegExp('<h1>' + P.TITLES[r.name] + '</h1>[\\s\\S]*\\(milestone ' + r.milestone + '\\)'));
  }
  for (const name of ['nothing', 'constructor']) assert.equal(P.titleOf(name), 'TABS');
});

test('an address that is no page leads back to Today', () => {
  assert.equal(P.notfound.title(), 'Not found');
  assert.match(s(P.notfound.render()), /<h1>Not found<\/h1>[\s\S]*<a href="#\/">Today<\/a>/);
});

test('the problems of the folder: errors first, every value escaped; none says so; past 500, how many more', () => {
  const m = { problems: [
    { level: 'warning', file: 'b.toml', where: 'x', message: 'w1' }, { level: 'error', file: 'b.toml', where: '', message: HOSTILE },
    { level: 'error', file: 'a.toml', where: HOSTILE, message: 'e2' }] };
  const out = s(P.problems.render({ model: m }));
  clean(out);
  assert.match(out, /2 errors, 1 warning\./);
  assert.match(out, /<a data-back href="#\/">/);
  assert.deepEqual(P.sorted(m.problems).map((p) => p.message), ['e2', HOSTILE, 'w1']);
  assert.match(s(P.problems.render({ model: { problems: [] } })), /The data folder has no problems/);
  const many = (n) => s(P.problems.render({ model: { problems: Array.from({ length: n }, () => m.problems[0]) } }));
  assert.equal((many(500).match(/class="problem-/g) || []).length, 500);
  assert.doesNotMatch(many(500), /more, shown/);
  assert.equal((many(501).match(/class="problem-/g) || []).length, 500);
  assert.match(many(501), /and 1 more, shown when these are fixed/);
});

test('a page the role can\'t open says why: the role, a folder read only, or settings.toml with a problem', () => {
  assert.equal(P.forbidden.title(), 'Not allowed');
  const ok = M.build(files());
  assert.match(s(P.forbidden.render({})), /Your role can't open this page/);
  for (const id of [null, '3']) assert.match(s(P.forbidden.render(ctx(ok, { actor: W.actor(ok, id) }))), /Your role can't open this page/);
  for (const id of ['1', '3']) assert.match(s(P.forbidden.render(ctx(ok, { actor: W.actor(ok, id), readOnly: true }))), /can't write a folder/);
  const bad = M.build(files(undefined, { 'settings.toml': 'schema = 1\n\'<img src=x>\' = 1\n' }));
  const out = s(P.forbidden.render(ctx(bad)));
  clean(out);
  assert.match(out, /The roles of this folder can't be known while settings\.toml has a problem/);
  assert.match(out, /&lt;img/);
  assert.match(out, /<a href="#\/problems">/);
});
