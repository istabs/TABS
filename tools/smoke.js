#!/usr/bin/env node
// npm run smoke: the application in a real browser, on the demonstration. Starts serve.js on a free port and Google
// Chrome headless (CHROME=<path> for another place), driven through its DevTools protocol as ContractMgr2's
// tools/visual/run.js does. Opens every address in the light and the dark theme, then adds, completes, drags and moves
// tasks with real clicks, keys and drags, and lets a reminder come due with the page looked at and with it hidden. Fails on a wrong result, a console error or a refusal of the security policy.
//   --shots DIR   also writes pictures there
// It stops what it started, and touches no data folder.
// @relation(BRD-0004, scope=file)
// @relation(CAL-0003, scope=file)
// @relation(UI-0026, scope=file)
// @relation(ALR-0008, scope=file)
// @relation(ALR-0009, scope=file)
// @relation(STO-0053, scope=file)
// @relation(STO-0054, scope=file)
// @relation(STO-0055, scope=file)
// @relation(ALR-0014, scope=file)
// @relation(ALR-0015, scope=file)
// @relation(TSK-0021, scope=file)
// @relation(TSK-0022, scope=file)
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createServer } = require('../serve.js');

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!fs.existsSync(CHROME)) throw new Error('Google Chrome is not at ' + CHROME + ': say where with CHROME=<path>');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tabs-smoke-'));
  const server = createServer().listen(0, '127.0.0.1');
  await new Promise((r) => server.on('listening', r));
  const url = 'http://localhost:' + server.address().port + '/?demo';
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--window-size=1280,900', '--user-data-dir=' + profile, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const gone = new Promise((r) => chrome.once('exit', r));
  let failed = 0, ws = null;
  try {
    let port = null;
    for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* not yet */ } }
    if (!port) throw new Error('Chrome did not start');
    const page = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r, no) => { ws.onopen = r; ws.onerror = () => no(new Error('no connection to Chrome')); });

    let n = 0, dragged = null;
    const waiting = new Map(), problems = [];
    const send = (method, params) => new Promise((r) => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data), p = m.params;
      if (m.id) { waiting.get(m.id)(m.result || m.error); waiting.delete(m.id); return; }
      if (m.method === 'Page.javascriptDialogOpening') { problems.push('the browser asks before leaving: something is not saved'); send('Page.handleJavaScriptDialog', { accept: true }); }
      if (m.method === 'Input.dragIntercepted') dragged = p.data;
      if (m.method === 'Runtime.exceptionThrown') problems.push(p.exceptionDetails.text + ' ' + ((p.exceptionDetails.exception || {}).description || ''));
      if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type)) problems.push(p.args.map((a) => a.value || a.description).join(' '));
      if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level)) problems.push(p.entry.text);
    };
    const val = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      return r.exceptionDetails ? 'EXCEPTION ' + r.exceptionDetails.exception.description : r.result.value;
    };
    const ok = (what, got, want) => {
      const good = JSON.stringify(got) === JSON.stringify(want);
      if (!good) failed++;
      console.log((good ? 'ok    ' : 'FAIL  ') + what + (good ? '' : ': ' + JSON.stringify(got) + ', not ' + JSON.stringify(want)));
    };
    // the middle of an element, or `part` of its height down, once what may cover it (a toast) is out of the way
    const point = async (sel, part) => {
      const p = await val(`(() => { document.querySelectorAll('.toast').forEach((t) => t.remove()); const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null;
        e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * ${part || 0.5} }; })()`);
      if (!p) throw new Error('not on the page: ' + sel);
      return p;
    };
    const mouse = (type, p) => send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const click = async (sel) => { const p = await point(sel); await mouse('mousePressed', p); await mouse('mouseReleased', p); await sleep(200); };
    const key = async (k, code) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: code, text: type === 'keyDown' && k === 'Enter' ? '\r' : undefined }); await sleep(200); };
    const drag = async (from, to, part) => {
      dragged = null;
      const a = await point(from);
      await mouse('mousePressed', a);
      await mouse('mouseMoved', { x: a.x + 8, y: a.y + 8 });
      for (let i = 0; i < 20 && !dragged; i++) await sleep(25);
      if (!dragged) { await mouse('mouseReleased', a); throw new Error('it can\'t be dragged: ' + from); }
      const b = await val(`(() => { const r = document.querySelector(${JSON.stringify(to)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * ${part || 0.5} }; })()`);
      for (const type of ['dragEnter', 'dragOver', 'drop']) await send('Input.dispatchDragEvent', { type, x: b.x, y: b.y, data: dragged });
      await mouse('mouseReleased', b);
      await sleep(250);
    };
    const shot = async (name) => { if (SHOTS) fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from((await send('Page.captureScreenshot', {})).data, 'base64')); };
    const go = async (hash) => { await val(`location.hash = ${JSON.stringify(hash)}`); await sleep(200); };
    const task = (id, field) => val(`TABS.shell.repo.model.task.get(${JSON.stringify(id)}).${field}`);
    const order = (status) => val(`[...document.querySelectorAll('[data-drop="${status}"] [data-drag]')].map((e) => e.dataset.drag)`);
    const focus = () => val('document.activeElement.id');

    for (const d of ['Runtime', 'Log', 'Page']) await send(d + '.enable');
    await send('Input.setInterceptDrags', { enabled: true });
    await send('Browser.grantPermissions', { origin: new URL(url).origin, permissions: ['notifications'] });
    // the work of each minute, to run it without waiting for the minute
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const every = setInterval; window.setInterval = (f, ms) => { if (ms === 60000) window.smokeMinute = f; return every(f, ms); };' });
    await send('Page.navigate', { url });
    await sleep(2000);

    for (const theme of ['light', 'dark']) {
      await val(`(() => { const s = document.querySelector('[data-theme-select]'); s.value = '${theme}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      const bad = await val(`(async () => { const out = []; for (const r of TABS.router.ROUTES) { location.hash = r.path.replace(':id', '1').replace(':entry', 'n0mj8e1a4k3w9pz'); await new Promise((x) => setTimeout(x, 60));
        const h = document.querySelector('#view h1'); if (!h || /could not|Not found/.test(h.textContent)) out.push(r.name); } return out; })()`);
      ok('every address is drawn, ' + theme, bad, []);
      for (const p of ['board', 'calendar']) { await go('#/' + p); await shot(p + '-' + theme); }
    }

    // add and complete
    await go('#/board');
    const add = async (line) => { await click('#quick'); await send('Input.insertText', { text: line }); await key('Enter', 13); return val(`TABS.shell.repo.model.tasks.find((t) => t.title === ${JSON.stringify(line.split(' due:')[0])}).id`); };
    const a = await add('Smoke one due:today'), b = await add('Smoke two');
    ok('added', [await task(a, 'status'), await task(b, 'status')], ['todo', 'todo']);
    await click('#done-' + a);
    ok('completed', await task(a, 'status'), 'done');
    await click('#done-' + a);
    ok('reopened', await task(a, 'status'), 'todo');

    // the board: dragged to another column, then before another card, then onto itself
    await drag('.card[data-drag="' + a + '"]', '[data-drop="waiting"]', 0.98);
    ok('dragged to Waiting', [await task(a, 'status'), (await order('waiting')).at(-1)], ['waiting', a]);
    const first = (await order('waiting'))[0];
    await drag('.card[data-drag="' + a + '"]', '.card[data-drag="' + first + '"]', 0.2);
    ok('dragged before the first', (await order('waiting')).slice(0, 2), [a, first]);
    const was = await task(a, 'position');
    await drag('.card[data-drag="' + a + '"]', '.card[data-drag="' + a + '"]', 0.5);
    ok('dropped where it was', await task(a, 'position'), was);
    ok('no mark left', await val("document.querySelectorAll('.dragging, .drop-target, .drop-before').length"), 0);
    // with the keyboard, the focus staying on the task
    await val(`document.getElementById('down-${a}').focus()`);
    await key('Enter', 13);
    ok('one place down', [(await order('waiting')).slice(0, 2), await focus()], [[first, a], (await order('waiting')).length > 2 ? 'down-' + a : 'card-' + a]);
    await val(`document.getElementById('right-${a}').focus()`);
    await key('Enter', 13);
    ok('to Done, where that arrow ends', [await task(a, 'status'), await focus()], ['done', 'card-' + a]);
    await val("document.querySelector('.toast button[data-action]').click()");
    await sleep(250);
    ok('undone', await task(a, 'status'), 'waiting');
    await shot('board-after');

    // the calendar
    await go('#/calendar');
    const today = await val("document.querySelector('.is-today').dataset.drop"), last = await val("[...document.querySelectorAll('[data-drop]')].at(-1).dataset.drop");
    await drag('.chip[data-drag="' + a + '"]', '[data-drop="' + last + '"]');
    ok('dragged to the last day shown', await task(a, 'due'), last);
    const put = (day) => val(`TABS.services.tasks.move_to_day(TABS.shell.repo, { person: '1', role: 'admin' }, '${a}', '${day}').then(() => 0)`);
    const week = await val(`TABS.taskCalendar.week(TABS.shell.repo.model, '${today}', [], Date.now()).map((d) => d.date)`);
    await put(week[2]);
    await go('#/calendar?week=' + today + '&q=Smoke');
    await shot('week');
    await val(`document.getElementById('later-${a}').focus()`);
    await key('Enter', 13);
    ok('a day later, the keyboard staying on it', [await task(a, 'due'), await focus()], [week[3], 'later-' + a]);
    await put(week[6]);
    await go('#/calendar?week=' + today);
    await val(`document.getElementById('later-${a}').focus()`);
    await key('Enter', 13);
    ok('out of the week shown', [await val(`!!document.getElementById('later-${a}')`), await focus()], [false, 'calendar-title']);
    await go('#/calendar');
    ok('week numbers in the month', await val("document.querySelectorAll('.calendar tbody th.week-number').length === document.querySelectorAll('.calendar tbody tr').length"), true);
    await shot('month-weeks');
    // beside the side panel
    await go('#/board');
    await click('[data-detail-mode="panel"]');
    await click('#card-' + b);
    ok('the side panel', await val("document.querySelector('#detail-panel h1').innerText.trim()"), 'Smoke two');
    await shot('board-panel');
    await click('#right-' + b);
    ok('moved with the panel open', [await task(b, 'status'), await val("document.querySelector('#detail-panel').hidden")], ['doing', false]);
    await click('[data-detail-mode="page"]');

    // the journal of a task: what changed, an entry written, corrected and deleted, and a draft that stays
    const journalOf = () => val("document.querySelector('#view [data-journal]').innerText"), type = async (sel, text) => { await val(`document.querySelector('${sel}').focus()`); await send('Input.insertText', { text }); };
    const answer = async (label) => { await val(`[...document.querySelectorAll('dialog[open] button')].find((b) => b.textContent === '${label}').click()`); await sleep(400); };
    const said = () => val("[...document.querySelectorAll('dialog[open] button')].map((b) => b.textContent)");
    await go('#/tasks/' + b);
    await sleep(200);
    ok('the changes are noted', [/Status: To do → Doing/.test(await journalOf()), /Created/.test(await journalOf())], [true, true]);
    await type('#id_text', 'An <b>entry</b> of [[task:1]]');
    await click('#entry-add');
    await sleep(200);
    ok('an entry, as text, with its link', [/An <b>entry<\/b> of /.test(await journalOf()), await val("!!document.querySelector('[data-journal] .entry a[href=\"#/tasks/1\"]')"), await val("document.querySelector('#id_text').value"), await val('TABS.shell.dirty')], [true, true, '', false]);
    await type('#id_text', 'A draft');
    await click('[data-action="archive"]');
    await click('[data-action="archive"]');
    ok('a draft stays while the task is changed', [await val("document.querySelector('#id_text').value"), await val('TABS.shell.dirty'), /Archived/.test(await journalOf())], ['A draft', true, true]);
    await val("document.querySelector('.journal').scrollIntoView()");
    await shot('journal');
    await click('[data-back]');
    ok('and is asked about before it is lost', (await said()).includes('Lose them'), true);
    await answer('Lose them');
    await go('#/tasks/' + b);
    await sleep(200);
    await click('[data-journal] .entry a[id^="entry-edit-"]');
    ok('its page', [await val("location.hash.includes('/journal/')"), await val("document.querySelector('#view textarea').value")], [true, 'An <b>entry</b> of [[task:1]]']);
    await val("document.querySelector('#view textarea').value = ''");
    await type('#view textarea', 'Corrected');
    await click('#view .form-actions button');
    await sleep(300);
    ok('corrected', [await val('location.hash'), /edited Today/.test(await journalOf()), /Corrected/.test(await journalOf())], ['#/tasks/' + b, true, true]);
    await click('#journal-written');
    ok('only what people wrote, the keyboard staying', [/Created/.test(await journalOf()), await focus()], [false, 'journal-written']);
    await click('#journal-both');
    await click('[data-action="delete-entry"]');
    await answer('OK');
    ok('deleted', /Corrected/.test(await journalOf()), false);
    // in the side panel, which asks before it is closed over a draft
    await go('#/board');
    await click('[data-detail-mode="panel"]');
    await click('#card-' + b);
    await sleep(200);
    ok('the journal in the panel', /Status: To do → Doing/.test(await journalOf()), true);
    await type('#id_text', 'In the panel');
    await click('#right-' + a);
    ok('a draft in the panel stays while another task is moved', [await val("document.querySelector('#id_text').value"), await val('TABS.shell.dirty')], ['In the panel', true]);
    await click('[data-panel-close]');
    ok('the panel asks', [(await said()).includes('Lose them'), await val("document.querySelector('#detail-panel').hidden")], [true, false]);
    await shot('journal-panel');
    await answer('Lose them');
    ok('and closes', [await val("document.querySelector('#detail-panel').hidden"), await val('TABS.shell.dirty')], [true, false]);
    await click('[data-detail-mode="page"]');
    // one that can't be written: said above every page, and written once it can
    await val(`(() => { const s = TABS.shell.storage, w = s.write; s.write = async function (p, t) { if (/journal/.test(p)) throw new Error('in use'); return w.call(this, p, t); }; window.mend = () => { s.write = w; }; })()`);
    await go('#/tasks/' + b);
    await click('[data-action="archive"]');
    ok('a journal that can\'t be written is said', [await val(`TABS.shell.repo.model.task.get('${b}').archived`), /is saved, but one line of its journal could not be written: .*in use\./.test(await val("document.getElementById('journal-states').innerText"))], [true, true]);
    await shot('journal-waits');
    await val('mend(); smokeMinute()');
    await sleep(300);
    ok('and no longer once it was', await val("document.getElementById('journal-states').innerText"), '');
    await click('[data-action="archive"]');

    // a reminder comes due: a toast in the page looked at, a notification while another tab is in front
    await go('#/alerts');
    const remind = (title) => val(`(async () => { const at = new Date(Date.now() + 2500).toISOString().slice(0, 19) + 'Z';
      const t = await TABS.services.tasks.save_task(TABS.shell.repo, { person: '1', role: 'admin' }, null, { title: '${title}', reminders: [{ at }] });
      window.dispatchEvent(new Event('focus')); return t.id; })()`);
    const waits = async (what, n) => { for (let i = 0; i < 30 && !(await val(what)); i++) await sleep(200); return val(what); };
    const seen = await remind('Smoke seen');
    ok('a toast for who looks at the page', await waits("[...document.querySelectorAll('.toast span')].some((t) => t.textContent === 'Reminder: Smoke seen')"), true);
    ok('the bell and the title', [await val("document.getElementById('bell-count').innerText"), await val("document.title.slice(0, 4)")], ['1', '(1) ']);
    await val("document.querySelector('.toast button[data-action]').click()");
    await sleep(250);
    ok('opened from it', await val('location.hash'), '#/tasks/' + seen);
    await go('#/alerts');
    await shot('alerts');
    await click('[data-action="dismiss"][data-id="' + seen + '"]');
    ok('dismissed', [await val("document.getElementById('bell-count').innerText"), await focus()], ['', 'alerts-title']);
    await remind('Smoke hidden');
    const other = (await send('Target.createTarget', { url: 'about:blank' })).targetId;
    await send('Target.activateTarget', { targetId: other });
    ok('hidden', await waits("document.visibilityState === 'hidden'"), true);
    ok('a notification for who does not', await waits("navigator.serviceWorker.ready.then((r) => r.getNotifications()).then((l) => l.map((x) => x.title + ', ' + x.actions.map((a) => a.title).join(', ')).join())"), 'Smoke hidden, Open, Snooze 10 min');
    ok('and the title', await val("document.title.slice(0, 4)"), '(1) ');
    // completed by somebody else meanwhile: the reading of each minute, not waited for here, closes its notification
    await val(`(() => { const f = TABS.shell.storage.files, p = Object.keys(f).find((k) => f[k].text.includes('"Smoke hidden"'));
      f[p] = { text: f[p].text.replace(/^status = .*\\n/m, '').replace('title = ', 'status = "done"\\ntitle = '), lastModified: Date.now() + 5000 }; smokeMinute(); })()`);
    ok('completed elsewhere while hidden', await waits("navigator.serviceWorker.ready.then((r) => r.getNotifications()).then((l) => !l.length && document.title[0] !== '(')"), true);
    ok('nothing said to nobody', await val("[...document.querySelectorAll('.toast span')].some((t) => /changed outside/.test(t.textContent))"), false);
    await send('Target.closeTarget', { targetId: other });
    await send('Page.bringToFront');
    ok('said once the page is seen', await waits("[...document.querySelectorAll('.toast span')].filter((t) => /changed outside/.test(t.textContent)).length"), 1);

    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
    for (const hash of ['#/', '#/tasks', '#/tasks/1', '#/tasks/1/journal/n0mj8e1a4k3w9pz', '#/tasks/1/edit', '#/board', '#/calendar', '#/calendar?week=' + today, '#/people', '#/settings', '#/alerts']) {
      await go(hash);
      ok('390 points wide, ' + hash, await val('document.documentElement.scrollWidth <= 390'), true);
      if (hash === '#/calendar') ok('month and week on a phone', await val("document.querySelectorAll('.calendar-span a').length && document.querySelector('.calendar-span').getClientRects().length > 0"), true);
      if (hash === '#/tasks/1') { await val("document.querySelector('.journal').scrollIntoView()"); await shot('narrow-journal'); }
      if (/board|calendar$|alerts/.test(hash)) await shot('narrow-' + hash.slice(2));
    }
    await send('Emulation.clearDeviceMetricsOverride');

    // several forms on a page: saving one keeps what is typed in another (UI-0032)
    await go('#/settings');
    const typed = "document.querySelector('#view [name=organisation]')";
    await val(`(() => { const e = ${typed}; e.value = 'Typed'; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    const forms = await val("[...document.querySelectorAll('#view form[data-form]')].map((f) => f.dataset.form)");
    await val("document.querySelector('#view form[data-form]:not(:has([name=organisation]))').requestSubmit()");
    await sleep(400);
    ok('kept while another form is saved', [forms.length > 1, await val(typed + '.value'), await val('TABS.shell.dirty')], [true, 'Typed', true]);
    await val('TABS.shell.dirty = false');

    // the start view: nothing of the folder is left in the header (UI-0020)
    await send('Page.navigate', { url: url.replace('?demo', '') });
    await sleep(800);
    ok('the start view shows no menu', await val("['main-nav', 'who', 'bell', 'tenant', 'problems-link'].filter((i) => document.getElementById(i).getClientRects().length)"), []);

    // restricted folders: the demonstration, then real folders of the browser's own file system, which asks no question
    const titles = () => val('TABS.shell.repo.model.tasks.length'), text = (sel) => val(`(document.querySelector(${JSON.stringify(sel)}) || {}).innerText`);
    const yes = async () => { await val("document.querySelector('dialog[open] button.default').click()"); await sleep(400); };
    await send('Page.navigate', { url: url + '&restricted' });
    await sleep(1500);
    ok('the demonstration with a restricted folder', [await titles(), await val('TABS.shell.repo.folders().map((f) => f.state)'), await val('TABS.shell.repo.model.problems.length')], [13, ['open'], 0]);
    ok('every address is drawn with a task of the restricted folder', await val(`(async () => { const out = []; for (const r of TABS.router.ROUTES) { const list = /lists/.test(r.path); if (/people|titles|entry/.test(r.path)) continue;
      location.hash = r.path.replace(':id', list ? 'n0mj5d3k0r1a2b3' : 'n0mj5d3k3u1g2h3'); await new Promise((x) => setTimeout(x, 60)); const h = document.querySelector('#view h1'); if (!h || /could not|Not found/.test(h.textContent)) out.push(r.name); } return out; })()`), []);
    await go('#/settings');
    await shot('restricted-settings');
    await click('[data-action="detach-folder"]');
    await yes();
    ok('detached', [await titles(), await val('!!TABS.shell.repo.attach')], [10, false]);
    await send('Page.navigate', { url: url.replace('?demo', '') });
    await sleep(800);
    const stub = `(async () => { const root = await navigator.storage.getDirectory(), F = async (n) => root.getDirectoryHandle(n, { create: true });
      window.showDirectoryPicker = async (o) => F(o.id === 'tabs-data' ? 'Base' : window.pick); })()`;
    await val(`(async () => { const root = await navigator.storage.getDirectory(), S = async (n) => new TABS.storage.FolderStorage(await root.getDirectoryHandle(n, { create: true }));
      const d = TABS.exampleData, put = async (s, files) => { for (const p of Object.keys(files)) await s.write(p, files[p]); };
      await put(await S('Base'), d.files); await put(await S('Board'), d.restricted.files); await put(await S('Other'), d.files); })()`);
    await val(stub);
    await click('[data-action="choose-folder"]');
    await sleep(800);
    await go('#/settings');
    for (const [name, says] of [['Base', /is the data folder that is open/], ['Other', /data folder of its own/]]) {
      await val(`window.pick = '${name}'`);
      await click('#attach-folder');
      await sleep(500);
      ok('not attached: ' + name, [says.test(await text('#messages')), await titles()], [true, 10]);
    }
    await val("window.pick = 'Board'");
    await click('#attach-folder');
    await sleep(700);
    ok('attached', [await titles(), await val('TABS.shell.repo.folders().map((f) => f.label + " " + f.state)')], [13, ['Board open']]);
    await click('#attach-folder');
    await sleep(500);
    ok('not twice', /already attached/.test(await text('#messages')), true);
    // a task to the restricted folder, from its form: the question, then the file
    await val("(() => { const e = document.querySelector('[data-who]'); e.value = '1'; e.dispatchEvent(new Event('change', { bubbles: true })); })()");
    // a task of the restricted folder is completed with its tick, from the list
    await go('#/tasks');
    const rid = await val("[...document.querySelectorAll('#view tr')].find((r) => r.querySelector('.badge.folder')).querySelector('.tick').dataset.id");
    await click('#done-' + rid);
    await sleep(500);
    ok('a restricted task is ticked from the list', [await val(`TABS.shell.repo.model.task.get('${rid}').status`), await val('TABS.shell.repo.model.task.get("' + rid + '").done_at !== null')], ['done', true]);
    await click('#done-' + rid);
    await sleep(500);
    ok('its folder is marked', await val("document.querySelector('#view .badge.folder').textContent"), 'in the restricted folder Board');
    await go('#/board');
    await shot('restricted-board');
    await go('#/tasks/new?list=n0mj5d3k0r1a2b3');
    ok('the form says where the task would be kept', await val("document.querySelector('#view [data-kept]').textContent"), 'Kept in the restricted folder “Board”.');
    await val("(() => { const e = document.querySelector('#view [name=list]'); e.value = 'in:'; e.dispatchEvent(new Event('change', { bubbles: true })); })()");
    ok('and says it again when another list is chosen', await val("document.querySelector('#view [data-kept]').textContent"), 'Kept in the data folder.');
    await shot('restricted-form');
    await val("window.TABS.shell.dirty = false");
    // the calendar kept in the data folder, before the task (with a date from now on) leaves it
    await val("TABS.services.tasks.save_task(TABS.shell.repo, { person: '1', role: 'admin' }, '9', { due: '2099-12-31' }).then(() => 0)");
    await go('#/alerts');
    ok('the calendar of which folder', await val("[...document.querySelectorAll('[name=folder] option')].map((o) => o.textContent)"), ['the data folder', 'Board']);
    await val("document.querySelector('#view form[data-form=calendar] [value=folder]').click()");
    await sleep(500);
    const cal = () => val("navigator.storage.getDirectory().then(async (r) => (await new TABS.storage.FolderStorage(await r.getDirectoryHandle('Base')).read('tasks/calendar.ics')).text)");
    const calendar = await cal(), nine = calendar.includes('UID:9@tabs');
    await go('#/tasks/9/edit');
    await val(`(() => { const e = document.querySelector('#view [name=list]'); e.value = 'n0mj5d3k0r1a2b3'; e.dispatchEvent(new Event('input', { bubbles: true })); e.form.requestSubmit(); })()`);
    await sleep(400);
    ok('asked before a move', /would go from the base folder to the restricted folder “Board”/.test(await text('dialog[open]')), true);
    await yes();
    ok('moved: its file is in the restricted folder only', await val(`navigator.storage.getDirectory().then(async (r) => { const has = async (n) => !!(await new TABS.storage.FolderStorage(await r.getDirectoryHandle(n)).read('tasks/items/9.toml')); return [await has('Base'), await has('Board')]; })`), [false, true]);
    ok('taken out of the calendar of the data folder, and nothing else', [nine, (await cal()).split('BEGIN:VEVENT').length], [true, calendar.split('BEGIN:VEVENT').length - 1]);
    // out again, with its journal and without it: three answers, and what the base then has of it
    const base = (p) => val(`navigator.storage.getDirectory().then(async (r) => ((await new TABS.storage.FolderStorage(await r.getDirectoryHandle('Base')).read('${p}')) || {}).text || '')`);
    const to = async (list, label) => {
      await go('#/tasks/9/edit');
      await val(`(() => { const e = document.querySelector('#view [name=list]'); e.value = '${list}'; e.dispatchEvent(new Event('input', { bubbles: true })); e.form.requestSubmit(); })()`);
      await sleep(400);
      const labels = await said();
      await answer(label);
      return labels;
    };
    const write = async (text) => { await go('#/tasks/9'); await type('#id_text', text); await click('#entry-add'); await sleep(300); };
    const RESTRICTED = 'n0mj5d3k0r1a2b3';
    await write('Restricted words');
    ok('asked what becomes of the journal', await to('in:', 'Cancel'), ['Move without the journal', 'Move with the journal', 'Cancel']);
    ok('cancelled: nothing moved', await base('tasks/items/9.toml'), '');
    await val('TABS.shell.dirty = false');
    await to('in:', 'Move without the journal');
    ok('without it: the base has only that it came', [/Restricted words/.test(await base('tasks/journal/9.toml')), (await base('tasks/journal/9.toml')).split('[[').length], [false, 2]);
    await to(RESTRICTED, 'Move');
    await write('Public words');
    await to('in:', 'Move with the journal');
    ok('with it: the base has it', /Public words/.test(await base('tasks/journal/9.toml')), true);
    await to(RESTRICTED, 'Move');
    ok('back in the restricted folder, nothing left to lose', [await base('tasks/items/9.toml'), await val('TABS.shell.dirty'), await val('location.hash'), await val("document.querySelector('#messages').innerText")], ['', false, '#/tasks', '']);
    // what is left for the worker has the restricted reminders while the folder is there or away, and none once detached
    await val(`(async () => { const at = new Date(Date.now() + 36e5).toISOString().slice(0, 19) + 'Z';
      await TABS.services.tasks.save_task(TABS.shell.repo, { person: '1', role: 'admin' }, null, { title: 'Smoke secret', list: 'n0mj5d3k0r1a2b3', reminders: [{ at }] }); window.dispatchEvent(new Event('focus')); })()`);
    const left = () => val("new Promise((r) => setTimeout(r, 500)).then(() => TABS.idb.get('alerts')).then((x) => x.alerts.some((a) => a.title === 'Smoke secret'))");
    ok('left for the worker', await left(), true);
    // the page opened again: the handles are kept, and both folders with them
    await send('Page.navigate', { url: url.replace('?demo', '') });
    await sleep(1500);
    if (await val("!!document.querySelector('[data-action=reopen-folder]')")) { await click('[data-action="reopen-folder"]'); await sleep(800); }
    ok('opened again with its restricted folder', [await titles(), await text('#folder-states')], [14, '']);
    await val("navigator.storage.getDirectory().then((r) => r.removeEntry('Board', { recursive: true }))");
    await val("window.dispatchEvent(new Event('focus'))");
    await sleep(500);
    ok('a folder that goes away is said', /“Board” can't be read: it is no longer there/.test(await text('#folder-states')), true);
    await shot('restricted-away');
    await send('Page.navigate', { url: url.replace('?demo', '') });
    await sleep(1500);
    if (await val("!!document.querySelector('[data-action=reopen-folder]')")) { await click('[data-action="reopen-folder"]'); await sleep(800); }
    ok('opened with that folder away, its reminders are still left for the worker', [await titles(), await left()], [9, true]);
    await go('#/settings');
    await click('table.folders [data-action="detach-folder"]');
    await yes();
    ok('detached, with what the base has', [await titles(), await text('#folder-states'), await val('TABS.folders.load().then((l) => l[0].restricted.length)')], [9, '', 0]);
    ok('and nothing of it is left for the worker', await left(), false);
    ok('console and security policy', problems, []);
  } finally {
    if (ws) ws.close();
    chrome.kill();
    server.close();
    await Promise.race([gone, sleep(5000)]);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  console.log(failed ? failed + ' failed' : 'all well');
  return failed ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.error('smoke: ' + e.message); process.exit(1); });
