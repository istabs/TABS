// The routes of the page, read from the address's hash.
// @relation(UI-0014, scope=file)
// @relation(UI-0019, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../app/js/ui/router.js');

test('every route is found by its own address, and names a milestone', () => {
  for (const r of R.ROUTES) {
    const hash = R.href(r.name, { id: 'n1', entry: 'e1' });
    assert.equal(R.parse(hash).name, r.name, hash);
    assert.match(r.milestone, /^M\d+$/);
  }
});

test('an empty address is Today; a trailing slash is accepted; "new" is not an id', () => {
  for (const hash of ['', '#', '#/', null, undefined]) assert.equal(R.parse(hash).name, 'today', String(hash));
  assert.equal(R.parse('#/tasks/').name, 'tasks:list');
  assert.equal(R.parse('#/tasks/new').name, 'tasks:create');
  assert.deepEqual(R.parse('#/tasks/n1/edit').params, { id: 'n1' });
  assert.deepEqual(R.parse('#/tasks/n1/journal/e1').params, { id: 'n1', entry: 'e1' });
});

test('an unknown path, a bad id and a malformed escape are not found', () => {
  for (const hash of ['#/nothing', '#tasks', '#/tasks/A1', '#/tasks/-a', '#/tasks/' + 'a'.repeat(41), '#/tasks/%E0%A4%A', '#/tasks/n1/other', '#/tasks/n1/journal', '#/tasks/n1/journal/E1', '#/tasks/n1/journal/e1/x'])
    assert.equal(R.parse(hash).name, 'notfound', hash);
});

test('the query is kept, read and changed; "page" is dropped unless asked to stay', () => {
  const route = R.parse('#/tasks?q=a+b&sort=due&page=2');
  assert.equal(R.get(route.query, 'q'), 'a b');
  assert.equal(R.get(route.query, 'none'), '');
  assert.equal(R.withQuery(route, { sort: 'title' }), '#/tasks?q=a+b&sort=title');
  assert.equal(R.withQuery(route, { sort: null }, true), '#/tasks?q=a+b&page=2');
  assert.equal(R.href('tasks:list', {}, { q: '', tag: ['x', 'y'] }), '#/tasks?tag=x&tag=y');
  assert.throws(() => R.href('tasks:detail', {}), /needs id/);
  assert.throws(() => R.href('nothing'), /No route/);
});
