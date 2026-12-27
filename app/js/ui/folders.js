/*
 * The data folders this browser opened with the folder chooser, so that the last one reopens with one click
 * (STO-0003), and a key for each, so that what the browser keeps for a folder ("Who am I?") is not mixed with
 * another's, even of the same name (STO-0007). The directory handles are kept in IndexedDB (a handle can't go into
 * localStorage); the browser asks again for permission with requestPermission when the person clicks "Reopen".
 *
 * Pure (tested in Node): remember(list, handle, same, newKey) -> {list, key}: the folder first, with the key it had
 * when `same(a, b)` (handle.isSameEntry) finds it in the list, or a new one; at most MAX folders.
 * Browser: load(), save(list), pick(), reopen(entry) over IndexedDB (idb.js) and the File System Access API.
 */
// @relation(STO-0003, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(root, node ? require('../idb.js') : root.TABS.idb);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).folders = api;
})(typeof self !== 'undefined' ? self : globalThis, function (root, I) {
  'use strict';

  var MAX = 10;
  var KEY = 'folders';

  // @relation(STO-0003, scope=function)
  async function remember(list, handle, same, newKey) {
    var kept = Array.isArray(list) ? list.filter(function (e) { return e && e.handle && typeof e.key === 'string'; }) : [];
    var found = null;
    for (var i = 0; i < kept.length && !found; i++) {
      var hit = false;
      try { hit = await same(kept[i].handle, handle); } catch (e) { hit = false; } // a handle of a folder gone
      if (hit) found = kept[i];
    }
    var entry = { key: found ? found.key : newKey(), name: handle.name, handle: handle };
    return { list: [entry].concat(kept.filter(function (e) { return e !== found; })).slice(0, MAX), key: entry.key };
  }

  // A key that no other folder of this browser has: random letters and digits.
  function newKey() {
    var bytes = new Uint8Array(9), out = '';
    root.crypto.getRandomValues(bytes);
    for (var i = 0; i < bytes.length; i++) out += (bytes[i] % 36).toString(36);
    return out;
  }

  /* ---------- browser only ---------- */

  // The folders remembered, newest first ([] where IndexedDB can't be used: a private window, file:// in some browsers).
  async function load() {
    try { var list = await I.get(KEY); return Array.isArray(list) ? list : []; } catch (e) { return []; }
  }
  async function save(list) {
    try { await I.put(KEY, list); } catch (e) { /* not remembered: the chooser still works */ }
  }

  // Choose a folder with the chooser (needs a click) and remember it: {handle, key}.
  async function pick() {
    var handle = await root.showDirectoryPicker({ mode: 'readwrite', id: 'tabs-data' });
    var r = await remember(await load(), handle, function (a, b) { return a.isSameEntry(b); }, newKey);
    await save(r.list);
    return { handle: handle, key: r.key };
  }

  // The permission of a remembered folder now: 'granted', 'prompt' or 'denied'.
  async function permission(entry) {
    try { return await entry.handle.queryPermission({ mode: 'readwrite' }); } catch (e) { return 'denied'; }
  }

  // Ask again (needs a click); the folder goes first in the list. Throws when the person refuses.
  async function reopen(entry) {
    if ((await entry.handle.requestPermission({ mode: 'readwrite' })) !== 'granted') {
      throw new Error('The browser was not allowed to use the folder "' + entry.name + '". Choose it again to give the permission.');
    }
    var list = await load();
    await save([entry].concat(list.filter(function (e) { return e.key !== entry.key; })).slice(0, MAX));
    return entry;
  }

  return { MAX: MAX, remember: remember, newKey: newKey, load: load, save: save, pick: pick, permission: permission, reopen: reopen };
});
