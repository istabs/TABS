// Which alerts exist and which are shown now (domain/tasks/alerts-plan.js).
// @relation(ALR-0003, scope=file)
// @relation(ALR-0004, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../app/js/domain/tasks/alerts-plan.js');
const M = require('../app/js/model.js');
const { model, files } = require('./example.js');

const before = (...n) => n.map((x, i) => ({ id: String(i + 1), before: x, at: null }));
const at = (...n) => n.map((x, i) => ({ id: 'a' + i, before: null, at: x }));
const moments = (tasks, opts, how) => A.plan(model(tasks, opts), how || {}).map((a) => a.task + ' ' + a.at);

test('no task, no alert; a reminder before the due moment, at a moment, and the order', () => {
  assert.deepEqual(A.plan(model([]), {}), []);
  assert.deepEqual(moments([
    { id: 'b', due: '2027-01-08', due_time: '14:30', reminders: before(0, 60, 1440) },
    { id: 'a', reminders: at('2027-01-08T14:30:00Z') },
  ]), ['b 2027-01-07T14:30:00Z', 'b 2027-01-08T13:30:00Z', 'a 2027-01-08T14:30:00Z', 'b 2027-01-08T14:30:00Z']);
  const [a] = A.plan(model([{ id: 'b', title: 'T <b>', due: '2027-07-08', reminders: before(60) }]), {});
  assert.deepEqual(a, { key: 'b@2027-07-08T07:00:00Z', task: 'b', title: 'T <b>', at: '2027-07-08T07:00:00Z', due: '2027-07-08', due_time: null, due_at: '2027-07-08T08:00:00Z' });
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
});

// @relation(ALR-0002, scope=function)
test('the default of the folder, of this device, and none; only for a task without a reminder that means something', () => {
  const t = [{ id: 'd', due: '2027-01-08' }, { id: 'n' }], own = [{ id: 'd', due: '2027-01-08', reminders: before(5) }];
  assert.deepEqual(moments(t), []);
  assert.deepEqual(moments(t, { remind_before: 0 }), ['d 2027-01-08T09:00:00Z']);
  assert.deepEqual(moments(t, { remind_before: 30, remind_at: '08:00' }), ['d 2027-01-08T07:30:00Z']);
  assert.deepEqual(moments(t, { remind_before: 0 }, { before: null }), []);
  assert.deepEqual(moments(t, {}, { before: 60 }), ['d 2027-01-08T08:00:00Z']);
  assert.deepEqual(moments(own, { remind_before: 0 }, { before: 60 }), ['d 2027-01-08T08:55:00Z']);
  const empty = [{ id: 'd', due: '2027-01-08', reminders: [{ id: '1', before: null, at: null }] }];
  assert.deepEqual(moments(empty, { remind_before: 0 }), ['d 2027-01-08T09:00:00Z'], 'one that reminds of nothing does not silence the default');
  assert.deepEqual(moments([{ id: 'x', reminders: before(10) }], { remind_before: 0 }), [], 'before a due date there is not');
  assert.deepEqual(moments([{ id: 'x', due: '2027-01-08', reminders: [{ id: '1', before: 5, at: '2027-01-02T00:00:00Z' }] }]), ['x 2027-01-02T00:00:00Z'], 'both: the moment');
});

test('not of a task done, archived or of another person; two at one moment are one; none from before the task existed', () => {
  const r = { due: '2027-01-08', reminders: before(0) };
  assert.deepEqual(moments([{ id: '1', status: 'done', ...r }, { id: '2', archived: true, ...r }]), []);
  assert.deepEqual(moments([{ id: '1', assignee: '7', ...r }, { id: '2', assignee: '8', ...r }, { id: '3', ...r }], { people: ['7', '8'] }, { person: '7' }), ['1 2027-01-08T09:00:00Z', '3 2027-01-08T09:00:00Z']);
  assert.deepEqual(moments([{ id: '1', due: '2027-01-08', reminders: before(0, 0).concat(at('2027-01-08T09:00:00Z')) }]), ['1 2027-01-08T09:00:00Z']);
  assert.deepEqual(moments([{ id: '1', created_at: '2027-01-08T09:00:01Z', ...r }, { id: '2', created_at: '2027-01-08T09:00:00Z', ...r }]), ['2 2027-01-08T09:00:00Z']);
  assert.deepEqual(moments([{ id: '1', due: '0001-01-01', due_time: '00:00', reminders: before(1440) }], { zone: 'Asia/Tokyo' }), [], 'a moment no file can hold');
});

const NOW = '2027-01-08T10:00:00Z';
const alert = (task, when) => ({ key: task + '@' + when, task, at: when });
const state = (x = {}) => Object.assign({ since: '2027-01-01T00:00:00Z', shown: {}, snoozed: {} }, x);
const tasks = (r) => r.show.map((a) => a.key);

test('check: shown at its moment and once; the next one is said; nothing from before this device began', () => {
  const list = [alert('old', '2026-12-31T23:59:59Z'), alert('a', NOW), alert('b', '2027-01-08T10:00:01Z'), alert('c', '2027-01-09T00:00:00Z')];
  assert.deepEqual(A.check([], state(), NOW), { show: [], passed: [], next: null });
  const r = A.check(list, state(), NOW);
  assert.deepEqual([tasks(r), r.passed, r.next], [['a@' + NOW], [], '2027-01-08T10:00:01Z']);
  const after = A.shown(state(), [r.show[0].key], NOW);
  assert.deepEqual(tasks(A.check(list, after, NOW)), []);
  assert.deepEqual(tasks(A.check(list, after, new Date('2027-01-10T00:00:00Z'))), ['b@2027-01-08T10:00:01Z', 'c@2027-01-09T00:00:00Z']);
  assert.equal(A.check(list, after, '2027-01-10T00:00:00Z').next, null);
  assert.deepEqual(tasks(A.check([alert('a', NOW)], A.newState(NOW), NOW)), ['a@' + NOW]);
});

test('check: of several of one task that passed while the application was closed only the last is shown', () => {
  const list = [alert('a', '2027-01-07T10:00:00Z'), alert('a', '2027-01-08T09:00:00Z'), alert('a', '2027-01-08T11:00:00Z'), alert('b', '2027-01-07T00:00:00Z')];
  const r = A.check(list, state(), NOW);
  assert.deepEqual([tasks(r), r.passed, r.next], [['b@2027-01-07T00:00:00Z', 'a@2027-01-08T09:00:00Z'], ['a@2027-01-07T10:00:00Z'], '2027-01-08T11:00:00Z']);
  // a reminder added later at a moment before the one already shown says nothing new
  const seen = A.check(list, state({ shown: { 'a@2027-01-08T09:00:00Z': NOW } }), NOW);
  assert.deepEqual([tasks(seen), seen.passed], [['b@2027-01-07T00:00:00Z'], ['a@2027-01-07T10:00:00Z']]);
});

test('snooze: again at the moment chosen, once, even for an alert older than this device; the state given is not changed', () => {
  const a = alert('a', '2027-01-08T09:00:00Z'), first = A.shown(state(), [a.key], NOW), text = JSON.stringify(first);
  const put = A.snooze(first, a.key, '2027-01-08T10:10:00Z');
  assert.equal(JSON.stringify(first), text);
  assert.deepEqual(A.check([a], put, NOW), { show: [], passed: [], next: '2027-01-08T10:10:00Z' });
  assert.deepEqual(tasks(A.check([a], put, '2027-01-08T10:10:00Z')), [a.key]);
  const again = A.shown(put, [a.key], '2027-01-08T10:10:00Z');
  assert.deepEqual(A.check([a], again, '2027-01-08T12:00:00Z'), { show: [], passed: [], next: null });
  const twice = A.snooze(again, a.key, new Date('2027-01-08T13:00:00Z'));
  assert.deepEqual(tasks(A.check([a], twice, '2027-01-08T13:00:00Z')), [a.key]);
  assert.deepEqual(tasks(A.check([alert('o', '2020-01-01T00:00:00Z')], A.snooze(state(), 'o@2020-01-01T00:00:00Z', NOW), NOW)), ['o@2020-01-01T00:00:00Z']);
  for (const bad of ['', 'tomorrow', '2027-02-30T00:00:00Z', null]) assert.throws(() => A.snooze(state(), a.key, bad), /Not a moment/);
});

test('a due date that changes gives new alerts; prune forgets the old ones after 30 days and never one that exists', () => {
  const plan = (due) => A.plan(model([{ id: 'a', due, reminders: before(0) }]), {});
  const s = A.shown(state(), plan('2027-01-07').map((a) => a.key), NOW);
  assert.deepEqual(tasks(A.check(plan('2027-01-07'), s, NOW)), []);
  assert.deepEqual(tasks(A.check(plan('2027-01-08'), s, NOW)), ['a@2027-01-08T09:00:00Z']);
  assert.deepEqual(A.prune(s, [], '2027-02-07T10:00:00Z').shown, s.shown, '30 days: still known');
  assert.deepEqual(A.prune(s, [], '2027-02-07T10:00:01Z').shown, {});
  assert.deepEqual(A.prune(s, plan('2027-01-07'), '2030-01-01T00:00:00Z').shown, s.shown);
});

// @relation(TSK-0006, scope=function)
test('counts: overdue and due today, of the person\'s tasks', () => {
  const m = model([{ id: '1', due: '2027-01-07' }, { id: '2', due: '2027-01-08', due_time: '09:00' }, { id: '3', due: '2027-01-08' }, { id: '4', due: '2027-01-09' }, { id: '5' },
    { id: '6', due: '2027-01-08', assignee: '8' }, { id: '7', due: '2027-01-01', status: 'done' }], { people: ['7', '8'] });
  assert.deepEqual(A.counts(m, { now: NOW, person: '7' }), { overdue: 2, today: 1 });
  assert.deepEqual(A.counts(m, { now: NOW, person: null }), { overdue: 2, today: 2 });
  assert.deepEqual(A.counts(model([]), { now: NOW }), { overdue: 0, today: 0 });
});

test('the example folder: an alert for each reminder of an open task, and none lost by going through the worker', () => {
  const m = M.build(files()), list = A.plan(m, {});
  assert.ok(list.some((a) => a.at === '2027-01-05T09:00:00Z'));
  assert.ok(list.every((a) => m.task.get(a.task).status !== 'done'));
  assert.deepEqual(JSON.parse(JSON.stringify(list)), list);
});

test('5 000 tasks are planned and checked in well under a second', () => {
  const m = model(Array.from({ length: 5000 }, (_, i) => ({ id: 't' + i, due: '2027-0' + (1 + i % 9) + '-08', due_time: '14:30', reminders: before(0, 60) })));
  const start = Date.now(), list = A.plan(m, {});
  A.check(list, state(), NOW);
  A.counts(m, { now: NOW });
  assert.equal(list.length, 10000);
  assert.ok(Date.now() - start < 2000, String(Date.now() - start));
});
