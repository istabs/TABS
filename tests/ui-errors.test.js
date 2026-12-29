// One function decides how every refusal is shown.
// @relation(UI-0003, scope=file)
// @relation(STO-0006, scope=file)
// @relation(STO-0020, scope=file)
// @relation(STO-0025, scope=file)
// @relation(UI-0021, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../app/js/ui/errors.js');
const { RepoError } = require('../app/js/repo.js');
const C = require('../app/js/services/common.js');
const L = require('../app/js/services/lists.js');
const P = require('../app/js/services/people.js');
const T = require('../app/js/services/tasks.js');
const { world, ADMIN } = require('./services.js');

// @relation(STO-0044, scope=function)
test('conflict: a question, Reload or Overwrite, with the files; no Overwrite when the conflict does not allow it', () => {
  const d = E.describe(RepoError('conflict', 'people.toml was changed outside', { paths: ['people.toml'], overwrite: true }));
  assert.deepEqual(d, { show: 'conflict', text: 'people.toml was changed outside', paths: ['people.toml'], overwrite: true });
  // Overwrite only when the conflict says it may be (STO-0044)
  for (const [v, may] of [[true, true], [false, false], [undefined, false], ['yes', false]]) assert.equal(E.describe(RepoError('conflict', 'x', { overwrite: v })).overwrite, may, String(v));
  assert.deepEqual(E.describe(RepoError('conflict', 'x')).paths, []);
});

// @relation(TSK-0013, scope=function)
// @relation(STO-0049, scope=function)
test('several folders: a move is a question; a folder that can\'t be used is said, and the view drawn again with what was typed', () => {
  for (const to of ['board', '']) assert.deepEqual(E.describe(C.ServiceError('It would go.', { name: 'Moving', move: { from: 'x', to } })), { show: 'move', text: 'It would go.', to });
  // @relation(TSK-0020, scope=line)
  for (const copy of [undefined, true]) assert.deepEqual(E.describe(C.ServiceError('It would go.', { name: 'Moving', move: { from: 'x', to: '', journal: { entries: 1, changes: 0 }, copy } })), { show: 'move', text: 'It would go.', to: '', journal: { entries: 1, changes: 0 }, copy: !!copy });
  for (const code of ['unavailable', 'folder']) assert.deepEqual(E.describe(RepoError(code, 'msg')), { show: 'message', text: 'msg', links: [], reload: true, keep: true });
});

test('a task moved whose calendar could not be changed: said, and the view drawn again', () => {
  for (const name of ['CalendarLeft', 'JournalLeft']) {
    const d = E.describe(C.ServiceError('It has moved.', { name }));
    assert.deepEqual([d.show, d.text, d.reload, !!d.keep], ['message', 'It has moved.', true, false]);
  }
});

test('the other codes of the repository: a message that stays; drawn again when the folder was read or partly written', () => {
  const cases = { stale: false, 'too-large': false, lock: false, 'read-only': false, write: false, twice: false, partial: true, unknown: false };
  for (const [code, reload] of Object.entries(cases)) {
    const d = E.describe(RepoError(code, 'msg ' + code));
    assert.equal(d.show, 'message', code);
    assert.equal(d.text, 'msg ' + code);
    assert.equal(d.reload, reload, code);
  }
  assert.equal(E.describe(RepoError('blocked', 'has a problem')).reload, false, 'a file to fix: nothing was read again');
  assert.equal(E.describe(RepoError('blocked', 'in use', { busy: true })).reload, true, 'a busy file: the folder was read again');
  const changed = E.describe(RepoError('blocked', 'no longer understood', { changed: true }));
  assert.deepEqual([changed.reload, changed.keep], [true, true]);
});

test('a FormError goes back to its form, with the message of each field', () => {
  const e = C.formError({ name: ['This field is required.'], group: ['Too long.', 'Bad.'] });
  const d = E.describe(e);
  assert.equal(d.show, 'form');
  assert.deepEqual(d.errors, { name: ['This field is required.'], group: ['Too long.', 'Bad.'] });
  assert.equal(E.leftOver(d.errors, ['name', 'group']), '');
  assert.equal(E.leftOver(d.errors, ['name']), 'Too long. Bad.', 'what no field shows is one message');
  assert.equal(E.leftOver({}, []), '');
  assert.equal(E.leftOver(undefined, []), '');
  assert.equal(E.describe(C.ServiceError('x', { name: 'FormError' })).show, 'message', 'a FormError without fields is a message');
});

test('the refusals of the services are messages; a deletion refused links to what uses the record', async () => {
  const w = await world({}, { 1: 'list = "1"\nassignee = "2"\n', 2: 'links = ["task:1"]\n' });
  const of = async (p) => { try { await p; } catch (e) { return E.describe(e, w.repo.model); } return assert.fail('not refused'); };
  const task = (id) => ({ href: '#/tasks/' + id + '/edit', label: 'Task ' + id });
  const d = await of(L.delete_list(w.repo, ADMIN, '1'));
  assert.equal(d.show, 'message');
  assert.deepEqual(d.links, [task('1')]);
  assert.deepEqual((await of(T.delete_task(w.repo, ADMIN, '1'))).links, [task('2')]);
  assert.deepEqual((await of(P.delete_person(w.repo, ADMIN, '2'))).links, [task('1')]);
  assert.deepEqual((await of(P.delete_title(w.repo, ADMIN, '1'))).links, [{ href: '#/people/1/edit', label: 'CSA - Carla' }]);
  const m = w.repo.model;
  assert.deepEqual(E.blockerLink(m, m.person.get('2')), { href: '#/people/2/edit', label: 'JPM' });
  assert.deepEqual(E.blockerLink(m, m.list.get('1')), { href: '#/lists/1/edit', label: 'Work' });
  for (const [x, b] of [[m, { id: '1', title: 'copy' }], [m, null], [m, {}], [m, { id: '../x' }], [null, m.task.get('1')], [undefined, m.task.get('1')]]) assert.equal(E.blockerLink(x, b), null);
  for (const name of ['Forbidden', 'NotFound', 'Unreadable', 'TaskError', 'ReadFailed']) {
    const x = E.describe(C.ServiceError('refused ' + name, { name, paths: ['tasks/items/1.toml'] }));
    assert.deepEqual([x.show, x.text, x.links, x.unexpected], ['message', 'refused ' + name, [], undefined], name);
  }
});

test('anything else is a message too, and marked unexpected (a bug, logged)', () => {
  const d = E.describe(new TypeError('x is undefined'));
  assert.deepEqual([d.show, d.text, d.unexpected], ['message', 'x is undefined', true]);
  assert.equal(E.describe(null).text, 'Something went wrong: null');
  assert.equal(E.describe('boom').text, 'Something went wrong: boom');
  assert.equal(E.describe({ name: 'AbortError' }).text, 'Something went wrong: AbortError');
});

// M9: a save written in part keeps the typed values of its form (STO-0020); a folder gone is said so (STO-0037)
// @relation(STO-0037, scope=function)
test('partial: the form drawn again keeps what was typed; gone: says so, nothing saved, offers to choose the folder again', () => {
  const partial = E.describe(RepoError('partial', 'settings.toml saved, but tasks/items/n1.toml could not be saved: refused', { paths: ['settings.toml'] }));
  assert.equal(partial.keep, true);
  assert.equal(partial.reload, true);
  for (const code of ['stale', 'too-large', 'lock', 'read-only', 'write', 'twice', 'blocked', 'conflict']) assert.ok(!E.describe(RepoError(code, 'x')).keep, code);
  const gone = E.describe(RepoError('gone', 'The data folder "d" is no longer there: … Put it back, or choose it again where it is now.'));
  assert.deepEqual(gone, { show: 'message', text: 'The data folder "d" is no longer there: … Put it back, or choose it again where it is now. Nothing was saved.', links: [], reload: false, gone: true });
});

// @relation(STO-0035, scope=function)
// @relation(STO-0037, scope=function)
test('readFailed: opening and reading again; a folder gone is never "could not be read" alone', () => {
  const gone = Object.assign(new Error('The data folder "d" is no longer there: x. Put it back, or choose it again where it is now.'), { code: 'gone' });
  assert.deepEqual(E.readFailed(gone, 'd', 'load'), { text: gone.message, gone: true });
  assert.deepEqual(E.readFailed(RepoError('gone', gone.message), 'd', 'refresh'),
    { text: gone.message + ' The page shows what it read before, and nothing can be saved until the folder is back.', gone: true });
  const other = Object.assign(new Error('The request is not allowed.'), { name: 'NotAllowedError' });
  assert.deepEqual(E.readFailed(other, 'd', 'load'), { text: 'The folder "d" could not be read: The request is not allowed.', gone: false });
  assert.deepEqual(E.readFailed(other, 'd', 'refresh'), { text: 'The data folder could not be read again (The request is not allowed). The page shows what it read before.', gone: false });
  assert.equal(E.readFailed('boom', '<b>', 'load').text, 'The folder "<b>" could not be read: Something went wrong: boom', 'escaped by the shell when shown');
});
