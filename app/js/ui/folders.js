/*
 * The data folders this browser opened with the folder chooser, so that the last one reopens with one click
 * (STO-0003), and a key for each, so that what the browser keeps for a folder ("Who am I?") is not mixed with
 * another's, even of the same name (STO-0007). The directory handles are kept in IndexedDB (a handle can't go into
 * localStorage); the browser asks again for permission with requestPermission when the person clicks "Reopen".
 *
 * An entry is {key, name, handle, restricted}: `restricted` are the restricted folders attached to it on this device,
 * [{key, name, handle, had}] in the order attached (`had`: it held files when it was last used, workspace.js). They are
 * kept here and nowhere else: nothing in the data folder says that they exist (STO-0053).
 *
 * Pure (tested in Node): remember(list, handle, same, newKey) -> {list, key}: the folder first, with the key and the
 * restricted folders it had when `same(a, b)` (handle.isSameEntry) finds it in the list, or a new key; at most MAX
 * folders. restrictedOf(entry): those that can be used. place(base, restricted, handle): what a folder chosen is.
 * Browser: load(), save(list), pick(), reopen(entry), pickRestricted(), change(key, fn), attached(key), allow(entries) over IndexedDB
 * (idb.js) and the File System Access API.
 */
// @relation(STO-0003, scope=file)
// @relation(STO-0053, scope=file)
// @relation(STO-0054, scope=file)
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
    var entry = { key: found ? found.key : newKey(), name: handle.name, handle: handle, restricted: restrictedOf(found) };
    return { list: [entry].concat(kept.filter(function (e) { return e !== found; })).slice(0, MAX), key: entry.key };
  }

  // The restricted folders of an entry: [] for one kept before there were any; what is not ours, or a key twice, is out.
  // @relation(STO-0053, scope=function)
  function restrictedOf(entry) {
    var keys = new Set();
    return (entry && Array.isArray(entry.restricted) ? entry.restricted : []).filter(function (r) {
      if (!r || !r.handle || typeof r.key !== 'string' || !r.key || keys.has(r.key)) return false;
      keys.add(r.key);
      return true;
    });
  }

  // What the folder `handle` is beside the base and the restricted folders attached: {what: 'base'}, {what: 'attached',
  // name}, {what: 'inside'} (it is inside the base) or {what: 'other'}. A handle of a folder that is gone is not it.
  // @relation(STO-0053, scope=function)
  async function place(base, restricted, handle) {
    var same = async function (h) { try { return await h.isSameEntry(handle); } catch (e) { return false; } };
    if (await same(base)) return { what: 'base' };
    for (var i = 0; i < restricted.length; i++) if (await same(restricted[i].handle)) return { what: 'attached', name: restricted[i].name };
    try { if (await base.resolve(handle)) return { what: 'inside' }; } catch (e) { /* it can't be told */ }
    return { what: 'other' };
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
  async function load() { return (await known()) || []; }
  // The same, or null when it can't be read, asked twice: a list that is not known is never written over, or one reading
  // that fails would make the browser forget every folder.
  // @relation(STO-0056, scope=function)
  async function known() {
    for (var i = 0; i < 2; i++) {
      try { var list = await I.get(KEY); return Array.isArray(list) ? list : []; } catch (e) { /* once more */ }
    }
    return null;
  }
  // The restricted folders attached to the base `key` as the browser has them now: another tab may have attached or
  // detached one. Null when the base is not remembered. Throws when the browser does not answer.
  // @relation(STO-0056, scope=function)
  async function attached(key) {
    var list = await I.get(KEY), e = Array.isArray(list) ? list.filter(function (x) { return x && x.key === key; })[0] : null;
    return e ? restrictedOf(e) : null;
  }
  async function save(list) {
    try { await I.put(KEY, list); } catch (e) { /* not remembered: the chooser still works */ }
  }

  // Choose a folder with the chooser (needs a click) and remember it: its entry.
  async function pick() {
    var handle = await root.showDirectoryPicker({ mode: 'readwrite', id: 'tabs-data' });
    var list = await known(), r = await remember(list, handle, function (a, b) { return a.isSameEntry(b); }, newKey);
    if (list) await save(r.list);
    return r.list[0];
  }

  // Choose a restricted folder (needs a click); the chooser starts where the last one was, apart from the data folders.
  // @relation(STO-0053, scope=function)
  function pickRestricted() { return root.showDirectoryPicker({ mode: 'readwrite', id: 'tabs-restricted' }); }

  // The restricted folders of the base `key` as fn(list) gives them, read and written in one step: another tab may
  // attach one too. Is it kept? Not in a private window, nor when the base itself is not remembered.
  // @relation(STO-0053, scope=function)
  async function change(key, fn) {
    var found = false;
    try {
      await I.update(KEY, function (list) {
        if (!Array.isArray(list) || !list.some(function (e) { return e && e.key === key; })) return undefined;
        found = true;
        return list.map(function (e) { return e && e.key === key ? Object.assign({}, e, { restricted: fn(restrictedOf(e)) }) : e; });
      });
    } catch (e) { return false; }
    return found;
  }

  // Asks for each folder whose permission the browser would ask for. It may want a click for each: one it does not ask
  // about, or that is refused, stays as it is, and the page offers to try it again.
  // @relation(STO-0054, scope=function)
  async function allow(entries) {
    for (var i = 0; i < entries.length; i++) {
      if ((await permission(entries[i])) !== 'prompt') continue;
      try { await entries[i].handle.requestPermission({ mode: 'readwrite' }); } catch (e) { /* no click left for it */ }
    }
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
    var list = await known(), kept = (list || []).filter(function (e) { return e && e.key === entry.key; })[0];
    if (kept) entry = Object.assign({}, entry, { restricted: restrictedOf(kept) }); // another tab may have attached one
    if (list) await save([entry].concat(list.filter(function (e) { return e && e.key !== entry.key; })).slice(0, MAX));
    return entry;
  }

  return { MAX: MAX, remember: remember, restrictedOf: restrictedOf, place: place, pickRestricted: pickRestricted, change: change, attached: attached, allow: allow, newKey: newKey, load: load, save: save, pick: pick, permission: permission, reopen: reopen };
});
