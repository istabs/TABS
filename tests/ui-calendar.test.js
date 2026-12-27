// The calendar drawn in Node and what its arrows and drops write: none, many in a day; month and week; the addresses;
// the first and last days a file can hold; each role; hostile text.
// @relation(CAL-0001, scope=file)
// @relation(CAL-0002, scope=file)
// @relation(CAL-0003, scope=file)
// @relation(CAL-0004, scope=file)
// @relation(UI-0036, scope=file)
// @relation(SEC-0004, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const calendar = require('../app/js/ui/pages/calendar.js');
const { pages, clean, HOSTILE } = require('./pages.js');

const open = (tasks, files) => pages({ calendar }, files, tasks);
const h1 = (html) => /<h1[^>]*>([^<]*)/.exec(html)[1];
const days = (html) => (html.match(/data-drop="[^"]+/g) || []).map((x) => x.slice(11));
const day = (html, d) => new RegExp('data-drop="' + d + '"[\\s\\S]*?</td>').exec(html)[0];
const due = (d, more) => 'due = "' + d + '"\n' + (more || '');

test('the month of today when the address says none or nonsense; months and weeks otherwise', async () => {
  const p = await open({});
  for (const q of ['', '?month=', '?month=2027-13', '?month=x', '?week=2027-02-30', '?month=constructor']) assert.equal(h1(p.open('#/calendar' + q).html), 'January 2027', q);
  const v = p.open('#/calendar');
  assert.equal(v.title, 'January 2027');
  assert.equal(days(v.html).length, 35);
  assert.deepEqual([days(v.html)[0], days(v.html).at(-1)], ['2026-12-28', '2027-01-31']);
  assert.match(day(v.html, '2027-01-05'), /aria-current="date"/);
  assert.equal((v.html.match(/is-today/g) || []).length, 1);
  assert.equal(h1(p.open('#/calendar?month=2028-02').html), 'February 2028');
  const w = p.open('#/calendar?week=2027-01-07&month=2030-01').html;
  assert.equal(h1(w), 'Week of 4 Jan 2027');
  assert.equal(days(w).length, 7);
});

test('before, after, today, and between month and week, keeping the filters', async () => {
  const p = await open({});
  const m = p.open('#/calendar?month=2027-01&list=1').html;
  for (const q of ['month=2026-12', 'month=2027-02', 'week=2027-01-05']) assert.match(m, new RegExp('href="#/calendar\\?[^"]*' + q));
  assert.match(m, /href="#\/calendar\?list=1&amp;month=2026-12"|href="#\/calendar\?month=2026-12&amp;list=1"/);
  assert.match(p.open('#/calendar?month=2027-03').html, /week=2027-03-01/, 'the first week of another month');
  const w = p.open('#/calendar?week=2027-01-07').html;
  for (const q of ['week=2026-12-31', 'week=2027-01-14', 'month=2027-01']) assert.match(w, new RegExp(q));
});

test('the first and the last days a file can hold', async () => {
  const p = await open({ a: due('0001-01-01'), z: due('9999-12-31') });
  const first = p.open('#/calendar?month=0001-01').html, last = p.open('#/calendar?week=9999-12-31').html;
  assert.equal(h1(first), 'January 1');
  assert.doesNotMatch(first, /The month before/);
  assert.match(first, /id="earlier-a"[^>]* disabled/);
  assert.doesNotMatch(last, /The week after/);
  assert.match(last, /id="later-z"[^>]* disabled/);
  assert.match(p.open('#/calendar?week=0001-01-01').html, /Week of 1 Jan 1</);
});

test('the tasks of a day: 4 in the month with a way to the others, all in the week; archived and undated ones never', async () => {
  const tasks = { x: '', y: due('2027-01-20', 'archived = true\n') };
  for (let i = 0; i < 5; i++) tasks['t' + i] = due('2027-01-20', 'due_time = "1' + i + ':00"\n');
  for (let i = 0; i < 4; i++) tasks['u' + i] = due('2027-01-21');
  const p = await open(tasks);
  const html = p.open('#/calendar').html;
  assert.equal((day(html, '2027-01-20').match(/class="chip"/g) || []).length, 4);
  assert.match(day(html, '2027-01-20'), /week=2027-01-20">and 1 more</);
  assert.doesNotMatch(day(html, '2027-01-21'), /more</);
  assert.match(day(html, '2027-01-20'), /10:00 Task t0/);
  const w = p.open('#/calendar?week=2027-01-20').html;
  assert.equal((day(w, '2027-01-20').match(/class="chip"/g) || []).length, 5);
  assert.doesNotMatch(html + w, /chip-x|chip-y/);
  assert.equal((p.open('#/calendar?q=t3').html.match(/id="chip-/g) || []).length, 1);
});

test('a week with more than 100 tasks in a day says so', async () => {
  const p = await open(Object.fromEntries(Array.from({ length: 101 }, (_, i) => ['t' + i, due('2027-01-20')])));
  assert.match(p.open('#/calendar?week=2027-01-20').html, /and 1 more, in Tasks/);
});

test('only who may change tasks moves them and adds one from a day', async () => {
  const p = await open({ a: due('2027-01-20') });
  for (const [o, may] of [[{ person: '2' }, true], [{ person: '3' }, false], [{ readOnly: true }, false]]) {
    const html = p.open('#/calendar', o).html;
    for (const re of [/id="drop-move"/, /data-drag=/, /data-action="shift"/, /#\/tasks\/new\?due=2027-01-20/]) assert.equal(re.test(html), may, JSON.stringify(o) + re);
  }
  const v = p.open('#/calendar', { person: '3' });
  await v.act('drop', { 'data-id': 'a', 'data-to': '2027-01-22' });
  assert.equal(v.refused.name, 'Forbidden');
  assert.deepEqual(p.w.writes, []);
});

test('the arrows and a drop change the day; the same day writes nothing; what the page does not show is said', async () => {
  const p = await open({ a: due('2027-01-20'), s: due('2027-01-20', 'start = "2027-01-19"\n') });
  const v = p.open('#/calendar'), of = (id) => p.w.repo.model.task.get(id);
  assert.match(v.html, /id="later-a"[^>]*aria-label="Move Task a to Thu 21 Jan 2027"/);
  await v.act('shift', { 'data-id': 'a', 'data-days': '1' });
  await v.act('shift', { 'data-id': 'a', 'data-days': '1' });
  await v.act('shift', { 'data-id': 'a', 'data-days': '-1' });
  assert.equal(of('a').due, '2027-01-21');
  assert.deepEqual(v.said, []);
  const n = p.w.writes.length;
  await v.act('drop', { 'data-id': 'a', 'data-to': '2027-01-21' });
  await v.act('shift', { 'data-id': 'zz', 'data-days': '1' });
  assert.equal(p.w.writes.length, n);
  await v.act('drop', { 'data-id': 's', 'data-to': '2027-01-11' });
  assert.deepEqual([of('s').due, of('s').start], ['2027-01-11', '2027-01-11']);
  assert.match(v.said.at(-1), /Moved 'Task s' to Mon 11 Jan 2027\. Its start moved/);
  await v.act('drop', { 'data-id': 'a', 'data-to': '2027-01-31' });
  const said = v.said.length;
  await v.act('shift', { 'data-id': 'a', 'data-days': '1' });
  assert.equal(v.said.length, said + 1);
  assert.match(v.said.at(-1), /Moved 'Task a' to Mon 1 Feb 2027\.$/);
  const asked = [], doc = { body: {}, getElementById: (id) => { asked.push(id); return id === 'calendar-title' ? { focus: () => asked.push('focus') } : null; } };
  doc.activeElement = doc.body;
  await v.act('shift', { 'data-id': 'a', 'data-days': '1' }, { ownerDocument: doc });
  assert.deepEqual(asked, ['chip-a', 'calendar-title', 'focus'], 'gone from the view: the keyboard goes to its heading');
  await v.act('drop', { 'data-id': 'a', 'data-to': 'nonsense' });
  assert.ok(v.refused);
});

test('hostile text stays text', async () => {
  const h = JSON.stringify(HOSTILE);
  const p = await open({}, { 'tasks/items/a.toml': 'schema = 1\ntitle = ' + h + '\ndue = "2027-01-05"\nlist = "1"\n',
    'tasks/tasks.toml': 'schema = 1\n\n[[lists]]\nid = "1"\nname = ' + h + '\nposition = 1\n' });
  clean(assert, p.open('#/calendar').html);
  clean(assert, p.open('#/calendar?week=2027-01-05').html);
  clean(assert, p.open('#/calendar?month=' + encodeURIComponent(HOSTILE)).html);
});
