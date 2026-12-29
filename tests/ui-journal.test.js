// The journal of a task on its page: what is shown of it (none, one, many; hostile; not readable), who may write, correct
// and delete, what is typed, and the page of an entry. The shell's part (what waits to be written, what is typed while the view is
// drawn again, the panel) is below, over main.js.
// @relation(TSK-0021, scope=file)
// @relation(TSK-0022, scope=file)
// @relation(SEC-0004, scope=file)
const test = require('node:test');
const assert = require('node:assert/strict');
const forms = require('../app/js/ui/pages/task-form.js');
const JV = require('../app/js/ui/pages/journal.js');
const S = require('../app/js/services/journal.js');
const V = require('../app/js/services/tasks.js');
const DP = require('../app/js/ui/detail-panel.js');
const IO = require('../app/js/toml-io.js');
const H = require('../app/js/ui/html.js');
const { texts } = require('./example.js');
const { pages, clean, HOSTILE } = require('./pages.js');
const { shell, El, formEl } = require('./page-shell.js');

const PAGES = { 'tasks:detail': forms.detail, 'tasks:journal': JV.edit };
const ADMIN = { person: '1', role: 'admin' };
const JP = 'tasks/journal/a.toml';
const entry = (id, more) => Object.assign({ id, at: '2027-01-02T10:00:00Z', by: '2', by_name: 'JPM', text: 'Text of ' + id, edited_at: null, edited_by: null, edited_by_name: '' }, more);
const change = (field, from, to, more) => Object.assign({ at: '2027-01-03T10:00:00Z', by: '1', by_name: 'CSA', field, from, to }, more);
const journal = (entries, changes) => IO.serialize('journal', { entries: entries || [], changes: changes || [] });
// The page of the task `a` with this journal
const open = (text, task) => pages(PAGES, text === null ? {} : { [JP]: text }, { a: task || '', b: '' });
// A stand-in of the view with the section in it, and the box it fills
function target(html) {
  const box = { innerHTML: '', isConnected: true, ownerDocument: { activeElement: null, getElementById: (id) => ({ focus: () => { box.focused = id; } }) }, contains: (x) => x.inside === true };
  return { box, querySelector: (q) => (q === '[data-journal]' && html.includes('data-journal>') ? box : null) };
}
const wait = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); };
// Opens the page, reads the journal, and draws it again with what was read.
async function shown(p, hash = '#/tasks/a', opts) {
  const v = p.open(hash, opts), at = target(v.html), m = v.page.mount(at, v.ctx());
  await wait();
  const first = v.html;
  v.redraw = true;
  v.render();
  return Object.assign(v, { first, at, mounted: m });
}
const count = (html, re) => (html.match(re) || []).length;

test('a change in words: every field the application notes, each with and without its values', () => {
  const say = (field, from, to) => JV.changeText({ field, from, to });
  for (const f of IO.NOTED) for (const v of [['', ''], ['x', ''], ['', 'x'], ['x', 'y']]) assert.match(say(f, ...v), /^[A-Z]/, f + ' has its own words');
  assert.deepEqual([say('due', '2027-01-08', '2027-01-15'), say('due', '', '2027-01-15'), say('due', '2027-01-08', ''), say('due', '', '')],
    ['Due: Fri 8 Jan 2027 → Fri 15 Jan 2027', 'Due: set to Fri 15 Jan 2027', 'Due: removed, was Fri 8 Jan 2027', 'Due: changed']);
  assert.deepEqual([say('status', 'todo', 'doing'), say('status', 'constructor', 'x'), say('priority', 'none', 'urgent')], ['Status: To do → Doing', 'Status: constructor → x', 'Priority: No priority → Urgent']);
  assert.deepEqual([say('tags', 'a', 'b, c'), say('links', '', 'task:1'), say('reminders', '1 hour before', '')], ['Tags: removed a; added b, c', 'Links: added task:1', 'Reminders: removed 1 hour before']);
  assert.deepEqual([say('checklist', '', 'x'), say('checklist', 'x', ''), say('checklist', 'x', 'y'), say('ticked', '', 'x'), say('unticked', '', 'x')],
    ['Checklist: added x', 'Checklist: removed x', 'Checklist: x → y', 'Ticked: x', 'Tick removed: x']);
  assert.deepEqual([say('completed', '2027-01-08', '2027-01-09'), say('completed', '', ''), say('undone', '2027-01-09', '2027-01-08'), say('undone', '', '')],
    ['Completed, was due Fri 8 Jan 2027; next Sat 9 Jan 2027', 'Completed', 'Completion taken back; due again Fri 8 Jan 2027', 'Completion taken back']);
  assert.deepEqual([say('archived', '', 'yes'), say('archived', 'yes', ''), say('notes', '', ''), say('folder', '', ''), say('due', '2027-02-31', 'soon')],
    ['Archived', 'Taken out of the archive', 'Notes changed', 'Came from another folder', 'Due: 2027-02-31 → soon']);
});

test('the page is drawn at once and filled when the journal was read: newest first, the creation last, a save together', async () => {
  const p = await open(journal([entry('e1'), entry('e2', { at: '2027-01-04T10:00:00Z', by: null, by_name: '' })],
    [change('due', '', '2027-01-08'), change('assignee', 'CSA', 'JPM'), change('title', 'A', 'B', { at: '2027-01-03T10:00:01Z' })]), 'created_at = 2027-01-01T10:00:00Z\ncreated_by = "2"\n');
  const v = await shown(p);
  assert.match(v.first, /Reading the journal…/);
  assert.match(v.at.box.innerHTML, /Text of e1/, 'filled without drawing the page again');
  const at = ['Text of e2', 'Title: A → B', 'Due: set to', 'Assignee: CSA → JPM', 'Text of e1', '</span> Created'].map((x) => v.html.indexOf(x));
  assert.ok(at.every((x, i) => x > 0 && (i === 0 || x > at[i - 1])), String(at));
  assert.match(v.html, /Sun 3 Jan 2027, 10:00, CSA:<\/span><ul><li>Due[^<]*<\/li><li>Assignee/);
  assert.match(v.html, /<strong>Yesterday, 10:00<\/strong>/, 'nobody is not named');
  assert.match(v.html, /<strong>Sat 2 Jan 2027, 10:00, JPM<\/strong>/);
  assert.ok(v.html.indexOf('data-form="entry"') < v.html.indexOf('data-journal>'), 'the box first');
});

test('a task without a journal, and one without a creation either', async () => {
  assert.match((await shown(await open(null))).html, /Nothing is in it yet\./);
  assert.match((await shown(await open(null, 'created_at = 2027-01-01T10:00:00Z\n'))).html, /Created/);
  assert.match((await shown(await open('  \n'))).html, /Nothing is in it yet\./);
});

test('who: the reference of then, that of now without it, an id that is nobody\'s; who corrected, when that is not the author', async () => {
  const E1 = '2027-01-04T09:00:00Z', at = (html, id) => html.slice(html.lastIndexOf('<li class="entry"', html.indexOf('Text of ' + id)), html.indexOf('Text of ' + id));
  const p = await open(journal([entry('now', { by_name: '' }), entry('gone', { by: '99', by_name: 'OLD' }), entry('lost', { by: '99', by_name: '' }),
    entry('self', { edited_at: E1, edited_by: '2', edited_by_name: 'JPM' }), entry('admin', { edited_at: E1, edited_by: '1', edited_by_name: 'CSA' }),
    entry('unsaid', { edited_at: E1 }), entry('both', { by: null, by_name: '', edited_at: E1 }), entry('named', { by: null, by_name: 'A', edited_at: E1, edited_by_name: 'B' }), entry('never')]));
  const { html } = await shown(p);
  assert.match(at(html, 'now'), /10:00, JPM</);
  assert.match(at(html, 'gone'), /10:00, OLD</);
  assert.match(at(html, 'lost'), /10:00, 99 \(not found\)</);
  assert.match(at(html, 'self'), /\(edited Yesterday, 09:00\)/);
  assert.match(at(html, 'admin'), /\(edited Yesterday, 09:00 by CSA\)/);
  assert.match(at(html, 'unsaid'), /\(edited Yesterday, 09:00 by somebody who did not say who they are\)/);
  assert.match(at(html, 'both'), /\(edited Yesterday, 09:00\)/);
  assert.match(at(html, 'named'), /\(edited Yesterday, 09:00 by B\)/);
  assert.doesNotMatch(at(html, 'never'), /edited/);
});

test('nothing of a journal is markup: entries, names, values; the links of an entry are those of the notes', async () => {
  const p = await open(journal([entry('e1', { text: HOSTILE + ' [[task:b|' + '<b>x</b>' + ']] [[task:zz]]', by_name: HOSTILE, edited_at: '2027-01-04T09:00:00Z', edited_by: '1', edited_by_name: HOSTILE })],
    [change('title', HOSTILE, HOSTILE, { by_name: HOSTILE }), change('status', HOSTILE, '__proto__'), change('list', HOSTILE, '')]));
  const v = await shown(p);
  clean(assert, v.html); clean(assert, v.at.box.innerHTML);
  assert.match(v.html, /<a href="#\/tasks\/b">&lt;b&gt;x/);
  assert.match(v.html, /jlink-missing">task:zz/);
  const e = await shown(p, '#/tasks/a/journal/e1');
  clean(assert, e.html);
});

test('50 rows are shown, the rest when asked, for that task only; what people wrote alone', async () => {
  const many = (n) => Array.from({ length: n }, (_, i) => entry('e' + i, { at: new Date(Date.UTC(2027, 0, 1) + i * 1000).toISOString().replace('.000', '') }));
  assert.doesNotMatch((await shown(await open(journal(many(50))))).html, /Show all/);
  const v = await shown(await open(journal(many(51), [change('title', 'A', 'B', { at: '2027-01-04T10:00:00Z' })])));
  assert.equal(count(v.html, /class="entry"/g), 49);
  assert.match(v.html, /Show all \(52\)/);
  await v.act('journal-all');
  assert.equal(v.redrawn, 1);
  v.render();
  assert.equal(count(v.html, /class="entry"/g), 51);
  assert.doesNotMatch(v.html, /Show all/);
  v.page.render(Object.assign(v.ctx(), { route: { params: { id: 'b' } } }));
  v.render();
  assert.match(v.html, /Show all/, 'asked again after another task');
  await v.act('journal-show', { 'data-value': 'written' });
  v.render();
  assert.doesNotMatch(v.html, /Title: A/);
  assert.match(v.html, /id="journal-written"[^>]*aria-pressed="true"/);
  const none = await shown(await open(journal([], [change('title', 'A', 'B')])));
  assert.match(none.html, /Nobody wrote in it yet\./);
  await none.act('journal-show', { 'data-value': '' });
  none.render();
  assert.match(none.html, /Title: A → B/);
});

test('one that can\'t be read or is not understood is said, with what is wrong; the task is shown all the same', async () => {
  let v = await shown(await open('schema = 1\n[[entries]\n'));
  assert.match(v.html, /The journal can&#39;t be shown: tasks\/journal\/a\.toml/);
  assert.match(v.html, /<h1>[\s\S]*Task a/);
  const p = await open(journal([entry('e1')])), read = p.w.repo.journal;
  p.w.repo.journal = async () => { throw new Error('The folder does not answer. ' + HOSTILE); };
  v = await shown(p);
  assert.match(v.html, /msg error">The folder does not answer/);
  clean(assert, v.html);
  p.w.repo.journal = async () => { throw new Error('Another reason'); };
  await v.mounted.read();
  assert.match(v.at.box.innerHTML, /Another reason/);
  p.w.repo.journal = async () => ({ blocked: true, data: null, problems: [{ level: 'warning', file: 'f', where: '', message: 'is odd' }, { level: 'error', file: 'f', where: 'at', message: 'is wrong' }, { level: 'warning', file: 'f', where: '', message: 'is odd' }] });
  await v.mounted.read();
  assert.match(v.at.box.innerHTML, /shown: f, at: is wrong\./, 'what keeps it from being shown, not a warning');
  p.w.repo.journal = read;
  await v.mounted.read();
  assert.match(v.at.box.innerHTML, /Text of e1/, 'shown once it can be read');
  // of another data folder with a task of the same id
  assert.match((await open(null)).open('#/tasks/a').html, /Reading the journal…/);
  v = await shown(await open(journal([entry('e1', { by_name: 'n'.repeat(201) })])));
  assert.match(v.html, /Text of e1/);
  assert.match(v.html, /<ul class="plain muted"><li>tasks\/journal\/a\.toml/, 'a warning beside what is understood');
});

test('read again: the rows change only when the journal did, the keyboard stays, and an answer that comes late is dropped', async () => {
  const p = await open(journal([entry('e1')])), v = await shown(p), box = v.at.box;
  box.innerHTML = 'untouched';
  await v.mounted.read();
  assert.equal(box.innerHTML, 'untouched');
  box.ownerDocument.activeElement = { id: 'entry-edit-e1', inside: true };
  await p.w.outside(JP, journal([entry('e1'), entry('e2')]));
  await v.mounted.read();
  assert.match(box.innerHTML, /Text of e2/);
  assert.equal(box.focused, 'entry-edit-e1');
  box.focused = null; box.ownerDocument.activeElement = { id: 'id_text', inside: false };
  await p.w.outside(JP, journal([entry('e1')]));
  await v.mounted.read();
  assert.equal(box.focused, null, 'the keyboard elsewhere is left there');
  // the first question is answered after the second
  const read = p.w.repo.journal.bind(p.w.repo); let free;
  p.w.repo.journal = async (id) => { const j = await read(id); await new Promise((r) => { free = r; }); return j; };
  const old = v.mounted.read();
  await wait();
  p.w.repo.journal = read;
  await p.w.outside(JP, journal([entry('e3')]));
  await v.mounted.read();
  free(); await old;
  assert.match(box.innerHTML, /Text of e3/);
  assert.doesNotMatch(box.innerHTML, /Text of e2/);
});

test('a journal that arrives after the person left, or after the panel was closed, draws nothing', async () => {
  for (const leave of [(v) => v.mounted.undo(), (v) => { v.at.box.isConnected = false; }]) {
    const p = await open(journal([entry('e1')])), v = p.open('#/tasks/a');
    v.at = target(v.html); v.mounted = v.page.mount(v.at, v.ctx());
    leave(v);
    await wait();
    assert.equal(v.at.box.innerHTML, '');
  }
  const p = await open(journal([entry('e1')])), v = p.open('#/tasks/nothing');
  assert.equal(v.page.mount(target(v.html), v.ctx()), null, 'no task, nothing to read');
});

test('who may write, correct and delete: administrator, author, another editor, viewer, a folder only to be read; the panel too', async () => {
  const p = await open(journal([entry('mine'), entry('other', { by: '1', by_name: 'CSA' }), entry('nobody', { by: null, by_name: '' })]));
  const what = async (opts) => { const { html } = await shown(p, '#/tasks/a', opts); return [html.includes('data-form="entry"'), ['mine', 'other', 'nobody'].filter((id) => html.includes('id="entry-edit-' + id) && html.includes('id="entry-delete-' + id)).join()]; };
  const roles = p.w.repo.model.settings.roles, editor = Object.keys(roles).find((id) => roles[id] === 'editor');
  assert.equal(editor, '2', 'the editor of the tests');
  assert.deepEqual(await what({ person: '1' }), [true, 'mine,other,nobody']);
  assert.deepEqual(await what({ person: '2' }), [true, 'mine']);
  assert.deepEqual(await what({ person: '2', panel: true }), [true, 'mine']);
  assert.deepEqual(await what({ person: null }), [false, '']);
  assert.deepEqual(await what({ person: '1', readOnly: true }), [false, '']);
  const e = (await shown(p, '#/tasks/a/journal/other', { person: '2' })).html;
  assert.match(e, /Only who wrote an entry/);
  assert.doesNotMatch(e, /<form/);
  for (const opts of [{ person: null }, { person: '1', readOnly: true }]) assert.doesNotMatch((await shown(p, '#/tasks/a/journal/mine', opts)).html, /<form|Text of/);
});

test('writing: the entry is there at once; blank, 5000 and 5001 characters; a failed write keeps what was typed', async () => {
  const p = await open(null), v = await shown(p);
  await v.send('entry', { text: 'First [[task:b]]' });
  assert.deepEqual(v.said, ['Written in the journal.']);
  v.render();
  assert.match(v.html, /First <a href="#\/tasks\/b">/);
  for (const [text, re] of [['  \n ', /required/], ['x'.repeat(5001), /At most 5000 characters \(this has 5001\)/]]) {
    await v.send('entry', { text });
    v.render();
    assert.match(v.html, new RegExp('has-error[\\s\\S]*field-error">[^<]*' + re.source));
  }
  const w = await shown(p);
  await w.send('entry', { text: 'x'.repeat(5000) });
  assert.equal(w.said.at(-1), 'Written in the journal.');
  p.w.storage.fail = () => true;
  await w.send('entry', { text: 'Not saved' });
  assert.match(w.said.at(-1), /could not be saved: disk full/);
  w.render();
  assert.match(w.html, />\nNot saved<\/textarea>/);
});

test('deleting: only the entry as it was shown', async () => {
  const p = await open(journal([entry('e1'), entry('e2')])), v = await shown(p);
  const read = (html, id) => new RegExp('data-entry="' + id + '" data-read="(\\d+)"').exec(html)[1];
  const n1 = read(v.html, 'e1');
  await v.act('delete-entry', { 'data-entry': 'e1', 'data-read': n1 });
  assert.equal(v.said.at(-1), 'Deleted the entry.');
  // the person looked at e2 as it was, and the section was filled again while the question was open
  const n2 = read((v.render(), v.html), 'e2');
  await p.w.outside(JP, journal([entry('e2', { text: 'Corrected', edited_at: '2027-01-04T09:00:00Z' })]));
  await v.mounted.read();
  for (const n of [n2, '0', 'x']) {
    await v.act('delete-entry', { 'data-entry': 'e2', 'data-read': n });
    assert.match(v.said.at(-1), /was changed since this page showed it/, n);
  }
  v.render();
  await v.act('delete-entry', { 'data-entry': 'e2', 'data-read': read(v.html, 'e2') });
  assert.equal(v.said.at(-1), 'Deleted the entry.');
  assert.equal(p.w.storage.files[JP], undefined, 'nothing left: no file');
  await v.act('delete-entry', { 'data-entry': 'e2', 'data-read': n2 });
  assert.match(v.said.at(-1), /no longer exists/);
});

test('the page of an entry: by its address it is read first; saved; gone; an entry or a task that is not there', async () => {
  const p = await open(journal([entry('e1')])), v = p.open('#/tasks/a/journal/e1');
  assert.match(v.html, /Reading the journal…/);
  v.page.mount(null, v.ctx());
  await wait();
  assert.equal(v.redrawn, 1);
  v.redraw = true; v.render();
  assert.match(v.html, />\nText of e1<\/textarea>/);
  v.redraw = false;
  assert.equal(v.page.mount(null, v.ctx()), null, 'not read again: the form is drawn from it');
  v.redraw = true;
  assert.doesNotMatch(v.page.render(Object.assign(v.ctx(), { canEdit: () => false })).text, /<form|Text of/, 'of a folder that can\'t be written now');
  await v.send('entry-edit', { text: 'Better' });
  assert.deepEqual([v.said.at(-1), v.went.at(-1)], ['Saved the entry.', '#/tasks/a']);
  const e = (await p.w.repo.journal('a')).data.entries[0];
  assert.deepEqual([e.text, e.by, e.edited_by], ['Better', '2', '1']);
  assert.match((await shown(p, '#/tasks/a/journal/none')).html, /Not found/);
  assert.match(p.open('#/tasks/none/journal/e1').html, /Not found/);
  p.w.repo.journal = async () => { throw new Error('in use'); };
  const other = await shown(p, '#/tasks/b/journal/e1');
  assert.match(other.html, /msg error">in use/);
  // left before the answer
  const q = await open(journal([entry('e1')])), x = q.open('#/tasks/a/journal/e1');
  x.page.mount(null, x.ctx()).undo();
  await wait();
  assert.equal(x.redrawn, undefined);
});

test('an entry changed elsewhere while it is corrected: refused, what was typed stays, what it now says is shown, and then it is saved', async () => {
  const p = await open(journal([entry('e1')])), v = await shown(p, '#/tasks/a/journal/e1');
  await p.w.outside(JP, journal([entry('e1', { text: 'Theirs', edited_at: '2027-01-04T09:00:00Z' })]));
  // read again and drawn meanwhile: the form is still of the entry as it was
  await JV.load(v.ctx(), 'a');
  v.render();
  await v.send('entry-edit', { text: 'Mine' });
  assert.match(v.said.at(-1), /was changed since this page showed it/);
  v.render();
  assert.match(v.html, />\nMine<\/textarea>[\s\S]*It now says<\/h2><div class="notes">Theirs/);
  v.render();
  assert.match(v.html, /It now says/, 'also when it is drawn once more');
  await v.send('entry-edit', { text: 'Both' });
  assert.equal(v.said.at(-1), 'Saved the entry.');
  assert.equal((await p.w.repo.journal('a')).data.entries[0].text, 'Both');
  // refused, and then not readable: what was typed is still there
  const y = await shown(p, '#/tasks/a/journal/e1'), read = p.w.repo.journal;
  await p.w.outside(JP, journal([entry('e1', { text: 'Again', edited_at: '2027-01-04T10:00:00Z' })]));
  p.w.repo.journal = async () => { throw new Error('in use'); };
  await y.send('entry-edit', { text: 'Typed' });
  y.render();
  assert.match(y.html, />\nTyped<\/textarea>/);
  p.w.repo.journal = read;
  // deleted elsewhere
  const w = await shown(p, '#/tasks/a/journal/e1');
  await p.w.outside(JP, journal([]));
  await w.send('entry-edit', { text: 'Late' });
  assert.match(w.said.at(-1), /no longer exists/);
  w.render();
  assert.match(w.html, />\nLate<\/textarea>/);
});

// @relation(TSK-0018, scope=function)
test('lines that wait are among the rows, and said not to be in the file yet', async () => {
  const p = await open(null);
  p.w.storage.fail = (x) => /journal/.test(x);
  await V.save_task(p.w.repo, ADMIN, 'a', { title: 'New title' });
  const v = await shown(p);
  assert.match(v.html, /is not in the file yet[\s\S]*Title: Task a → New title/);
  p.w.storage.fail = null;
  await p.w.repo.refresh();
  await v.mounted.read();
  assert.match(v.at.box.innerHTML, /Title: Task a → New title/);
  assert.doesNotMatch(v.at.box.innerHTML, /not in the file yet/);
});

/* ---------- the shell ---------- */

const T1 = '#/tasks/1';
const quiet = (s) => { s.ids.view.find = null; };
// A form of the view, changed by the person, and what the shell looks for it with
const typed = (s, ...list) => { s.ids.view.find = (q) => (q.startsWith('form[data-form]') ? list.filter((f) => !(q.includes('[data-keep]:') || q === 'form[data-keep]')) : []); };

// @relation(TSK-0018, scope=function)
test('what could not be written in a journal is said above every page while it waits, and no longer once it is written', async () => {
  const s = await shell(texts(), { hash: T1 }), write = s.storage.write.bind(s.storage), title = '<b>A</b> & B';
  const states = () => s.ids['journal-states'].innerHTML, save = (fields) => { s.behaviour.action = (ctx) => ctx.run((repo) => V.save_task(repo, ctx.actor, '1', fields)); return s.click({ 'data-action': 'act' }); };
  assert.equal(states(), '');
  s.storage.write = async (p, t) => { if (/journal/.test(p)) throw new Error('<i>in use</i>.'); return write(p, t); };
  await save({ title });
  assert.match(states(), /“<a href="#\/tasks\/1">&lt;b&gt;A&lt;\/b&gt; &amp; B<\/a>” is saved, but one line of its journal could not be written: [^<]*&lt;i&gt;in use&lt;\/i&gt;\.<\/p>/);
  assert.match(states(), /Closing this page before then loses it/);
  await save({ title: 'C', priority: 'low' });
  assert.match(states(), /3 lines of its journal/);
  s.ids['journal-states'].innerHTML = 'same 3 lines';
  s.w.TABS.shell.repo.unnoted.get('1').tried = 0;
  await s.focus();
  assert.equal(states(), 'same 3 lines', 'not drawn again while it says the same: its links keep the keyboard');
  await s.hash('#/tasks');
  assert.match(states(), /3 lines/, 'on every page');
  s.storage.write = write;
  await s.minute();
  assert.equal(states(), '');
  // a change that could not be told: until the next save
  const repo = s.w.TABS.shell.repo;
  repo.unnoted.set('1', { lines: [], why: 'a defect' });
  await s.focus();
  assert.match(states(), /could not be noted in its journal: a defect\.<\/p>/);
  assert.doesNotMatch(states(), /tried again/);
  for (let i = 0; i < 12; i++) repo.unnoted.set('x' + i, { lines: [{}], why: 'w' });
  await save({ title: 'D' });
  assert.equal(count(states(), /is saved, but/g), 10);
  assert.match(states(), /And \d+ more\./);
});

test('what a page reads beside the model is read again after a reading that drew nothing; undone when the view is drawn or left', async () => {
  const s = await shell(texts()), log = [];
  s.TABS.pages['tasks:detail'] = { title: () => 't', render: () => H.html`<p>x</p>`, mount: () => { const n = log.filter((x) => /^on/.test(x)).length; log.push('on' + n); return { undo: () => log.push('off' + n), read: () => log.push('read' + n) }; } };
  await s.hash(T1);
  await s.focus(); await s.minute();
  assert.deepEqual(log, ['on0', 'read0', 'read0']);
  s.storage.files['tasks/items/1.toml'] = { text: s.storage.files['tasks/items/1.toml'].text.replace(/^title = .*$/m, 'title = "Changed"'), lastModified: ++s.storage.clock };
  await s.focus();
  assert.deepEqual(log.slice(3), ['off0', 'on1']);
  await s.hash('#/tasks');
  await s.focus();
  assert.deepEqual(log.slice(5), ['off1']);
  // the panel has its own, undone when it shows another task
  let show;
  s.TABS.detailPanel.wire = (view, fn) => { show = fn; return { reopen() {}, close() {}, state: () => null }; };
  await s.hash('#/board');
  show(new El('aside'), T1); show(new El('aside'), '#/tasks/2');
  await s.focus();
  assert.deepEqual(log.slice(6), ['on2', 'off2', 'on3', 'read3']);
  await s.hash('#/tasks');
  assert.equal(log.at(-1), 'off3');
});

test('an entry being typed: another action draws the page again around it, the folder is still read, and leaving asks', async () => {
  const s = await shell(texts(), { hash: T1 }), draft = formEl('entry', { text: ['', 'A draft'] }, { 'data-apart': '' });
  typed(s, draft);
  await s.input(draft);
  const drawn = () => s.pageCalls.length;
  let n = drawn();
  s.behaviour.action = async (ctx) => { if (await ctx.run((repo) => V.save_task(repo, ctx.actor, '1', { priority: 'low' }))) ctx.done('Saved.'); };
  await s.click({ 'data-action': 'act' });
  assert.ok(drawn() > n, 'drawn again');
  assert.equal(draft.elements[0].value, 'A draft');
  assert.equal(s.w.TABS.shell.dirty, true, 'still something to lose');
  n = drawn();
  s.storage.files['tasks/items/1.toml'] = { text: s.storage.files['tasks/items/1.toml'].text.replace(/^title = .*$/m, 'title = "Changed"'), lastModified: ++s.storage.clock };
  await s.minute();
  assert.ok(drawn() > n);
  assert.equal(s.last().ctx.model.task.get('1').title, 'Changed');
  assert.equal(s.w.TABS.shell.dirty, true);
  // refused: the page shows what is saved, with the draft
  n = drawn();
  s.behaviour.action = (ctx) => ctx.run(() => { throw new Error('no'); });
  await s.click({ 'data-action': 'act' });
  assert.ok(drawn() > n);
  await s.click({ href: '#/tasks' });
  assert.match(s.asked.at(-1), /changes that are not saved/);
  assert.equal(s.w.TABS.shell.dirty, true);
  // beside a form of a record that was changed, nothing is drawn again
  const record = formEl('task', { title: ['a', 'b'] });
  typed(s, draft, record);
  n = drawn();
  await s.minute();
  s.behaviour.action = async (ctx) => { if (await ctx.run(() => true)) ctx.done('Saved.'); };
  await s.click({ 'data-action': 'act' });
  assert.equal(drawn(), n);
  quiet(s);
});

test('a long text is not lost to a refusal that says nothing of the form', async () => {
  const s = await shell(texts(), { hash: T1 }), f = formEl('f', { text: ['', 'Long'] });
  for (const keep of [true, false]) {
    s.behaviour.form = (ctx, values) => ctx.run(() => { throw Object.assign(require('../app/js/services/common.js').ServiceError('Changed.', { name: 'Changed' })); }, { form: 'f', values, fields: ['text'], keep });
    await s.submit(f);
    assert.deepEqual(JSON.parse(JSON.stringify(s.last().ctx.fill('f', { text: 'stored' }))), { text: keep ? 'Long' : 'stored' });
    s.w.TABS.shell.formState = null;
  }
});

// The panel: over the real detail-panel.js, with the few elements it touches.
test('closing the panel, showing another task in it or going back to pages asks first when something typed would be lost', () => {
  const listen = () => { const map = {}; return { map, addEventListener: (t, fn) => { map[t] = fn; } }; };
  const cls = () => ({ add() {}, remove() {} });
  const panel = { hidden: true, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, removeAttribute(k) { delete this.attrs[k]; }, contains: () => false, scrollTop: 0 };
  const layout = Object.assign(listen(), { querySelectorAll: () => [] }), page = Object.assign(listen(), { getAttribute: () => 'page', setAttribute() {} });
  const view = { querySelector: (q) => (q === '#split-layout' ? layout : panel), querySelectorAll: () => [page] };
  const link = (href) => ({ getAttribute: () => href, closest: () => null });
  const click = (what, href) => layout.map.click({ button: 0, preventDefault() {}, target: { closest: (q) => (what === 'close' ? (q === '[data-panel-close]' ? {} : null) : q === 'a[data-detail]' ? link(href) : null) } });
  const was = { document: globalThis.document, localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), innerWidth: globalThis.innerWidth };
  globalThis.document = { body: { classList: cls() }, dispatchEvent() {} };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => 'panel', setItem() {} } });
  globalThis.innerWidth = 1400;
  try {
    const waits = [], drawn = [];
    let ask = false;
    DP.wire(view, (p, h) => drawn.push(h), null, (go) => { if (ask) waits.push(go); else go(); });
    click('open', '#/tasks/1');
    assert.deepEqual([drawn, panel.hidden], [['#/tasks/1'], false]);
    ask = true;
    click('open', '#/tasks/2'); click('close'); page.map.click();
    assert.deepEqual([drawn.length, panel.hidden, waits.length], [1, false, 3], 'nothing until the person answers');
    waits[0]();
    assert.equal(panel.getAttribute('data-panel-url'), '/tasks/2');
    waits[1]();
    assert.equal(panel.hidden, true);
    ask = false;
    DP.wire(view, (p, h) => drawn.push(h));
    click('open', '#/tasks/3');
    assert.equal(drawn.at(-1), '#/tasks/3', 'without a guard, as before');
  } finally {
    globalThis.document = was.document; globalThis.innerWidth = was.innerWidth;
    if (was.localStorage) Object.defineProperty(globalThis, 'localStorage', was.localStorage); else delete globalThis.localStorage;
  }
});
