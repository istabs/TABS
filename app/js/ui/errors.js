/*
 * How a refusal or a failure is shown to the person: one function, so that no page handles an error code by itself.
 * The services throw a ServiceError (common.js: FormError, Forbidden, NotFound, InUse, Unreadable...) and the
 * repository a RepoError (repo.js: conflict, stale, blocked, too-large, lock, partial, gone, read-only, write, twice);
 * describe() turns either into what the shell does. From ContractMgr2's ui/errors.js.
 *
 *   {show: 'form', errors: {field: [message]}, text}     the form is shown again with a message under each field
 *   {show: 'conflict', text, paths, overwrite}           a question: Reload (read the folder again, the edit is not
 *                                                       saved) or, only when `overwrite` is true, Overwrite (save it
 *                                                       over the change made outside; STO-0044)
 *   {show: 'move', text, to}                            a question: the task goes to another folder, `to` ('' is the
 *                                                       base), and others will be able to read it, or no longer (TSK-0013).
 *                                                       With `journal`, {entries, changes}, also asks whether its journal
 *                                                       goes with it (TSK-0020); `copy`: it is a copy that is removed
 *   {show: 'message', text, links, reload, keep, gone}  an error message that stays in the page until the next
 *                                                       action (UI-0003); links: the records to change first; reload:
 *                                                       the folder was read again or partly written, so the view is
 *                                                       drawn again; keep: a form drawn again keeps what was typed;
 *                                                       gone: the data folder is no longer there, and the message
 *                                                       offers to choose it again (STO-0037)
 *
 * readFailed(e, name, when) is the message of a reading of the whole folder that failed: when it is opened ('load')
 * or read again when the window gets the focus ('refresh', STO-0035).
 *
 * Every text is the error's own message: the services and the repository write them for the person, with the files
 * they name; the shell escapes them like anything else.
 */
// @relation(UI-0003, scope=file)
// @relation(UI-0021, scope=file)
// @relation(STO-0006, scope=file)
// @relation(STO-0020, scope=file)
// @relation(STO-0025, scope=file)
// @relation(STO-0037, scope=file)
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node ? require('./router.js') : root.TABS.router);
  if (node) module.exports = api;
  else (root.TABS = root.TABS || {}).errors = api;
})(typeof self !== 'undefined' ? self : globalThis, function (R) {
  'use strict';

  // A record that holds back a deletion, as a link to the page where it is changed. Which kind a record is comes from
  // the model's own maps, not from its fields.
  // @relation(UI-0021, scope=function)
  function blockerLink(m, b) {
    if (!m || !b) return null;
    if (m.task.get(b.id) === b) return { href: R.href('tasks:edit', { id: b.id }), label: b.title };
    if (m.list.get(b.id) === b) return { href: R.href('lists:edit', { id: b.id }), label: b.name };
    if (m.person.get(b.id) === b) return { href: R.href('people:edit', { id: b.id }), label: b.name ? b.ref + ' - ' + b.name : b.ref };
    return null;
  }

  function textOf(e) {
    if (e && typeof e.message === 'string' && e.message) return e.message;
    return 'Something went wrong: ' + String(e && e.name ? e.name : e);
  }

  // @relation(UI-0003, scope=function)
  // @relation(STO-0006, scope=function)
  // @relation(STO-0044, scope=function)
  function describe(e, m) {
    var text = textOf(e);
    if (e && e.name === 'RepoError') {
      switch (e.code) {
        case 'conflict': return { show: 'conflict', text: text, paths: e.paths || [], overwrite: e.overwrite === true };
        // the folder was read again (a file in use, or no longer understood): what the page shows is not what it holds
        case 'blocked': return { show: 'message', text: text, links: [], reload: !!(e.busy || e.changed), keep: !!(e.busy || e.changed) };
        // written in part: drawn again as it is now, the form with what was typed
        case 'partial': return { show: 'message', text: text, links: [], reload: true, keep: true };
        // a restricted folder that can't be used, or a record that is of another: what the page shows of it may be old
        case 'unavailable': case 'folder': return { show: 'message', text: text, links: [], reload: true, keep: true };
        case 'gone': return { show: 'message', text: text + ' Nothing was saved.', links: [], reload: false, gone: true };
        default: return { show: 'message', text: text, links: [], reload: false }; // stale, too-large, lock, read-only, write, twice
      }
    }
    if (e && e.name === 'FormError' && e.errors && Object.keys(e.errors).length) {
      return { show: 'form', errors: e.errors, text: text };
    }
    // @relation(TSK-0013, scope=line)
    if (e && e.name === 'Moving' && e.move) return Object.assign({ show: 'move', text: text, to: e.move.to }, e.move.journal ? { journal: e.move.journal, copy: !!e.move.copy } : {});
    if (e && e.name && Array.isArray(e.blockers) && Object.prototype.hasOwnProperty.call(e, 'errors')) {
      // a ServiceError: Forbidden, NotFound, InUse, Unreadable (its message names the files and what to do)
      var links = e.blockers.map(function (b) { return blockerLink(m, b); }).filter(Boolean);
      // CalendarLeft, JournalLeft: the task was moved or deleted (ALR-0014, TSK-0020); Changed: the page showed an older record, so it is drawn again (STO-0047)
      return { show: 'message', text: text, links: links, reload: ['Changed', 'CalendarLeft', 'JournalLeft'].indexOf(e.name) >= 0 };
    }
    return { show: 'message', text: text, links: [], reload: false, unexpected: true };
  }

  // The message of a reading of the whole folder that failed: {text, gone}. `when`: 'load' (opening it, `name` is the
  // folder's) or 'refresh' (the window got the focus: the page keeps what it showed, STO-0035).
  // @relation(STO-0035, scope=function)
  // @relation(STO-0037, scope=function)
  function readFailed(e, name, when) {
    var gone = !!(e && e.code === 'gone');
    if (when === 'load') return { text: gone ? textOf(e) : 'The folder "' + name + '" could not be read: ' + textOf(e), gone: gone };
    if (gone) return { text: textOf(e) + ' The page shows what it read before, and nothing can be saved until the folder is back.', gone: true };
    return { text: 'The data folder could not be read again (' + textOf(e).replace(/\.$/, '') + '). The page shows what it read before.', gone: false };
  }

  // The errors of a FormError that no field of the form shows: one message.
  function leftOver(errors, shown) {
    return Object.keys(errors || {}).filter(function (k) { return shown.indexOf(k) < 0; })
      .map(function (k) { return errors[k].join(' '); }).join(' ');
  }

  return { describe: describe, blockerLink: blockerLink, leftOver: leftOver, readFailed: readFailed };
});
