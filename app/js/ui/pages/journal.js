/*
 * The journal of a task on its page and in the side panel (a section after the notes), and the page that corrects an entry.
 *
 *   section(ctx, t)      the section: the box to write in, and what was read last or "Reading the journal…"
 *   mount(target, ctx)   reads the journal and fills the section; {undo, read} for the shell: `read` again after each reading
 *                        of the folder that did not draw the view again
 *   actions, forms       those of the section, for the page of the task (task-form.js)
 *   edit                 the page of one entry, #/tasks/<id>/journal/<entry>
 *
 * A journal is not in the model (TSK-0016): it is read when it is shown. The last readings are kept here, so that a view drawn
 * again shows at once what it showed, and a deletion names the entry as the person saw it (STO-0047). Everything a
 * journal says is of the folder and goes through html`` (SEC-0004).
 */
// @relation(TSK-0021, scope=file)
// @relation(TSK-0022, scope=file)
// @relation(SEC-0004, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('../html.js') : root.TABS.html, node ? require('../forms.js') : root.TABS.forms,
    node ? require('./task-views.js') : root.TABS.taskViews, node ? require('./shell-pages.js') : root.TABS.pages,
    node ? require('../../util.js') : root.TABS.util, node ? require('../../domain/days.js') : root.TABS.days,
    node ? require('../../domain/tasks/journal.js') : root.TABS.taskJournal, node ? require('../../services/journal.js') : root.TABS.services.journal);
  if (node) module.exports = api;
  else {
    root.TABS.journalViews = api;
    root.TABS.pages['tasks:journal'] = api.edit;
  }
})(typeof self !== 'undefined' ? self : globalThis, function (H, F, TV, P, U, D, J, S) {
  'use strict';

  var html = H.html, attr = H.attr;
  var FIRST = 50; // rows shown before "Show all"
  var MAX = 5000; // characters of an entry (services/journal.js)
  var KEPT = 5;   // readings

  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  /* ---------- what was read ---------- */

  var readings = [], asked = 0, got = 0, number = 0; // the newest last: {n, repo, id, journal or null, error}
  var choice = { written: false, all: null }; // only what people wrote; the task whose rows are all shown

  function readingOf(ctx, id) {
    var r = readings[readings.length - 1];
    return r && r.repo === ctx.repo && r.id === id ? r : null;
  }

  // Reads the journal of the task `id`. Never throws: what went wrong is what the section says. An answer that comes after that of
  // a later question is dropped. One that says the same as the last leaves it, so that nothing is drawn for it.
  // @relation(TSK-0021, scope=function)
  async function load(ctx, id) {
    var n = ++asked, repo = ctx.repo, out = { repo: repo, id: id, journal: null, error: '' }, was;
    try {
      var j = await repo.journal(id);
      if (j.blocked || !j.data) out.error = 'The journal can\'t be shown: ' + (j.problems.length ? problemText(first(j.problems)) + '.' : 'it is not understood.');
      else out.journal = { entries: j.data.entries, changes: j.data.changes, waiting: j.waiting, problems: j.problems };
    } catch (e) { out.error = e && e.message ? e.message : String(e); }
    if (n < got) return;
    got = n;
    was = readingOf({ repo: repo }, id);
    if (was && was.error === out.error && JSON.stringify(was.journal) === JSON.stringify(out.journal)) return;
    out.n = ++number;
    readings.push(out);
    if (readings.length > KEPT) readings.shift();
  }

  function problemText(p) { return p.file + (p.where ? ', ' + p.where + ':' : '') + ' ' + p.message; }
  // The problem that keeps it from being understood, before any warning.
  function first(problems) { return problems.filter(function (p) { return p.level === 'error'; })[0] || problems[0]; }

  function entryIn(journal, id) { return journal ? journal.entries.filter(function (e) { return e.id === id; })[0] || null : null; }

  /* ---------- a row ---------- */

  var LABEL = { title: 'Title', list: 'List', status: 'Status', priority: 'Priority', start: 'Start', due: 'Due', due_time: 'Due time', repeat: 'Repeats',
    assignee: 'Assignee', tags: 'Tags', links: 'Links', reminders: 'Reminders', checklist: 'Checklist' };
  var SEVERAL = ['tags', 'links', 'reminders']; // `from`: what was removed, `to`: what was added

  function valueText(field, v) {
    if (field === 'status' && own(TV.STATUS, v)) return TV.STATUS[v];
    if (field === 'priority' && own(TV.PRIORITY, v)) return TV.PRIORITY[v];
    return U.isDate(v) ? D.plain(v) : v; // never "Today": it is of another day
  }

  // One change in words. The values are texts of the folder: they are shown as they are, whatever they say.
  // @relation(TSK-0021, scope=function)
  function changeText(c) {
    var from = valueText(c.field, c.from), to = valueText(c.field, c.to), label = own(LABEL, c.field) ? LABEL[c.field] : c.field;
    switch (c.field) {
      case 'notes': return 'Notes changed';
      case 'archived': return c.to ? 'Archived' : 'Taken out of the archive';
      case 'folder': return 'Came from another folder';
      case 'ticked': return 'Ticked: ' + to;
      case 'unticked': return 'Tick removed: ' + to;
      case 'completed': return 'Completed' + (from ? ', was due ' + from : '') + (to ? '; next ' + to : '');
      case 'undone': return 'Completion taken back' + (to ? '; due again ' + to : '');
    }
    if (SEVERAL.indexOf(c.field) >= 0 || (c.field === 'checklist' && !(from && to))) {
      return label + ': ' + ([from ? 'removed ' + from : '', to ? 'added ' + to : ''].filter(Boolean).join('; ') || 'changed');
    }
    return label + ': ' + (from && to ? from + ' → ' + to : to ? 'set to ' + to : from ? 'removed, was ' + from : 'changed');
  }

  // Who, by the reference the person had then; without it, by the one of now. '' for nobody.
  function whoText(m, by, name) {
    var p = by ? m.person.get(by) : null;
    return name || (p ? p.ref : by ? by + ' (not found)' : '');
  }

  // When an entry was corrected, and by whom when that is not who wrote it.
  function editedText(ctx, e) {
    if (!e.edited_at) return '';
    var m = ctx.model, by = whoText(m, e.edited_by, e.edited_by_name), same = (e.edited_by || null) === (e.by || null) && (e.by || by === whoText(m, e.by, e.by_name));
    return 'edited ' + TV.momentText(m, e.edited_at, ctx.now) + (same ? '' : by ? ' by ' + by : ' by somebody who did not say who they are');
  }

  function rowHtml(ctx, t, r, n) {
    var m = ctx.model, who = whoText(m, r.by, r.by_name), when = TV.momentText(m, r.at, ctx.now) + (who ? ', ' + who : ''), e = r.entry;
    if (r.kind === 'created') return html`<li><span class="muted">${when}:</span> Created</li>`;
    if (r.kind === 'changes') {
      return r.changes.length === 1 ? html`<li><span class="muted">${when}:</span> ${changeText(r.changes[0])}</li>`
        : html`<li><span class="muted">${when}:</span><ul>${r.changes.map(function (c) { return html`<li>${changeText(c)}</li>`; })}</ul></li>`;
    }
    var edited = editedText(ctx, e), may = ctx.canEdit(t) && S.may_change(m, ctx.actor, e);
    return html`<li class="entry"><div class="entry-head"><strong>${when}</strong>${edited ? html` <span class="muted">(${edited})</span>` : ''}${may ? html`
  <span class="entry-actions"><a id="entry-edit-${e.id}" href="${ctx.href('tasks:journal', { id: t.id, entry: e.id })}" aria-label="Edit the entry of ${when}">Edit</a>
  <button type="button" id="entry-delete-${e.id}" data-action="delete-entry" data-entry="${e.id}" data-read="${n}" data-confirm="Delete this entry of the journal?" aria-label="Delete the entry of ${when}">Delete</button></span>` : ''}</div>
<div class="notes">${TV.notesHtml(ctx, e.text)}</div></li>`;
  }

  /* ---------- the section ---------- */

  // What the section shows under the box: what was read last.
  // @relation(TSK-0021, scope=function)
  function content(ctx, t) {
    var r = readingOf(ctx, t.id), wait = ctx.repo.unnoted.get(t.id);
    if (!r) return html`<p class="muted" role="status">Reading the journal…</p>`;
    if (!r.journal) return html`<p class="msg error">${r.error}</p>`;
    var j = r.journal, rows = J.rows({ entries: j.entries, changes: J.resumed(j.changes, j.waiting) }, t);
    if (choice.written) rows = rows.filter(function (x) { return x.kind === 'entry'; });
    var some = choice.all === t.id ? rows : rows.slice(0, FIRST);
    return html`${wait && wait.lines.length ? html`<p class="muted">What waits to be written is shown here, and is not in the file yet.</p>` : ''}${j.problems.length
      ? html`<ul class="plain muted">${j.problems.slice(0, 5).map(function (p) { return html`<li>${problemText(p)}</li>`; })}${j.problems.length > 5 ? html`<li>and ${j.problems.length - 5} more</li>` : ''}</ul>` : ''}
${rows.length ? html`<ul class="plain journal-rows">${some.map(function (x) { return rowHtml(ctx, t, x, r.n); })}</ul>` : html`<p class="muted">${choice.written ? 'Nobody wrote in it yet.' : 'Nothing is in it yet.'}</p>`}
${some.length < rows.length ? html`<p><button type="button" id="journal-all" data-action="journal-all">Show all (${rows.length})</button></p>` : ''}`;
  }

  // `data-apart`: the box is no form of the record, so the view may be drawn again around it (main.js, `apart`).
  // @relation(TSK-0021, scope=function)
  // @relation(TSK-0022, scope=function)
  function section(ctx, t) {
    var show = function (written, label) {
      return html`<button type="button" id="journal-${written ? 'written' : 'both'}" data-action="journal-show" data-value="${written ? 'written' : ''}" aria-pressed="${String(choice.written === written)}">${label}</button>`;
    };
    if (choice.all !== t.id) choice.all = null;
    return html`<section class="journal" aria-label="Journal"><h2>Journal</h2>
${ctx.canEdit(t) ? html`<form method="post" class="stack" id="entry-form" data-form="entry" data-apart>
  ${F.field({ name: 'text', label: 'Write in the journal', type: 'textarea', rows: 3, max: MAX, required: true }, ctx.fill('entry', {}).text, ctx.errors('entry'))}
  <p class="form-actions"><button type="submit" id="entry-add">Add</button></p>
</form>` : ''}
<p class="journal-show" role="group" aria-label="What the journal shows">${show(false, 'All')} ${show(true, 'Written only')}</p>
<div data-journal>${content(ctx, t)}</div></section>`;
  }

  // Fills the section of the view just drawn, now and at each `read`; nothing once it was undone: the person left. The box is not
  // touched, and what had the keyboard among the rows has it again.
  // @relation(TSK-0021, scope=function)
  function mount(target, ctx) {
    var id = ctx.route.params.id, gone = false, t = ctx.model.task.get(id), box = t ? target.querySelector('[data-journal]') : null;
    if (!box) return null;
    var drawn = content(ctx, t).text;
    async function read() {
      await load(ctx, id);
      if (gone || box.isConnected === false) return;
      var next = content(ctx, t), active, focus;
      if (next.text === drawn) return;
      drawn = next.text;
      active = box.ownerDocument.activeElement;
      focus = active && active.id && box.contains(active) ? active.id : null;
      H.put(box, next);
      active = focus ? box.ownerDocument.getElementById(focus) : null;
      if (active) active.focus({ preventScroll: true });
    }
    read();
    return { undo: function () { gone = true; }, read: read };
  }

  var actions = {
    'journal-show': function (ctx, el) { choice.written = el.getAttribute('data-value') === 'written'; ctx.render(); },
    'journal-all': function (ctx) { choice.all = ctx.route.params.id; ctx.render(); },
    // @relation(TSK-0022, scope=function)
    // @relation(STO-0047, scope=function)
    'delete-entry': async function (ctx, el) {
      var id = ctx.route.params.id, entry = el.getAttribute('data-entry'), n = +el.getAttribute('data-read');
      var r = readings.filter(function (x) { return x.n === n && x.repo === ctx.repo && x.id === id; })[0];
      // not known any more how it was shown: as changed
      var shown = (r && entryIn(r.journal, entry)) || { text: null, edited_at: null };
      var ok = await ctx.run(async function (repo) { await S.delete_entry(repo, ctx.actor, id, entry, shown); await load(ctx, id); });
      if (ok) ctx.done('Deleted the entry.');
    }
  };

  var forms = {
    // @relation(TSK-0022, scope=function)
    entry: async function (ctx, values) {
      var id = ctx.route.params.id;
      var ok = await ctx.run(async function (repo) { var e = await S.add_entry(repo, ctx.actor, id, values.text); await load(ctx, id); return e; },
        { form: 'entry', values: values, fields: ['text'], keep: true });
      if (ok) ctx.done('Written in the journal.');
    }
  };

  /* ---------- the page of an entry ---------- */

  // The entry the form was drawn from: {repo, key, was, over}. `over`: it was changed elsewhere, which the person was told, so
  // the next drawing starts from it as it is now, with what they typed.
  var editing = null;

  // @relation(TSK-0022, scope=function)
  function entryShown(ctx) {
    var p = ctx.route.params, key = p.id + ':' + p.entry, r = readingOf(ctx, p.id), e = r ? entryIn(r.journal, p.entry) : null;
    var mine = editing && editing.repo === ctx.repo && editing.key === key ? editing : null;
    if (mine && ctx.redraw && (!mine.over || !e)) return mine;
    editing = e ? { repo: ctx.repo, key: key, was: e, over: false, now: !!(mine && mine.over && ctx.form) } : null;
    return editing;
  }

  var edit = {
    title: function () { return 'Edit an entry of the journal'; },
    render: function (ctx) {
      var p = ctx.route.params, t = ctx.model.task.get(p.id), r = readingOf(ctx, p.id), x;
      if (!ctx.can.edit) return P.forbidden.render(ctx);
      if (!t) return P.notfound.render(ctx);
      if (!ctx.canEdit(t)) return P.forbidden.render(ctx, t);
      x = entryShown(ctx);
      var head = html`<p><a data-back href="${ctx.href('tasks:detail', { id: t.id })}">‹ Back</a></p><h1>Edit an entry of the journal</h1>
<p class="muted">${t.title}</p>`;
      if (!x && (!r || !ctx.redraw)) return html`${head}<p class="muted" role="status">Reading the journal…</p>`;
      if (!x && !r.journal) return html`${head}<p class="msg error">${r.error}</p>`;
      if (!x) return P.notfound.render(ctx);
      if (!S.may_change(ctx.model, ctx.actor, x.was)) return html`${head}<p class="msg error">Only who wrote an entry of the journal, or an administrator, can change it.</p>`;
      return html`${head}${F.form({ name: 'entry-edit', cls: 'stack', fields: [{ name: 'text', label: 'Entry', type: 'textarea', rows: 8, max: MAX, required: true, help: '[[task:3]] or [[person:CSA|text]] links a record.' }],
        values: ctx.fill('entry-edit', { text: x.was.text }), errors: ctx.errors('entry-edit') })}
${x.now ? html`<h2>It now says</h2><div class="notes">${TV.notesHtml(ctx, x.was.text)}</div>` : ''}
${F.actions({})}`;
    },
    // Reached by its address, the journal may not have been read, or not since the entry was written.
    mount: function (target, ctx) {
      var p = ctx.route.params, r = readingOf(ctx, p.id), gone = false;
      if (ctx.redraw || !ctx.model.task.has(p.id) || (r && entryIn(r.journal, p.entry))) return null;
      load(ctx, p.id).then(function () { if (!gone) ctx.render(); });
      return { undo: function () { gone = true; } };
    },
    forms: {
      // @relation(TSK-0022, scope=function)
      // @relation(STO-0047, scope=function)
      'entry-edit': async function (ctx, values) {
        var p = ctx.route.params, x = editing;
        if (!x) return;
        var ok = await ctx.run(async function (repo) {
          var e;
          try { e = await S.edit_entry(repo, ctx.actor, p.id, p.entry, values.text, x.was); } catch (error) {
            if (error && error.name === 'Changed') { await load(ctx, p.id); x.over = true; }
            throw error;
          }
          await load(ctx, p.id);
          return e;
        }, { form: 'entry-edit', values: values, fields: ['text'], keep: true });
        if (ok) ctx.done('Saved the entry.', ctx.back(ctx.href('tasks:detail', { id: p.id })));
      }
    }
  };

  return { section: section, mount: mount, actions: actions, forms: forms, edit: edit, content: content, changeText: changeText, load: load };
});
