# Architecture

As built (M7: the shell, the pages, the board, the calendar, the alerts and the shared folder). The intended design is in [PLAN.md](../PLAN.md).

A static page: HTML, CSS and classic scripts in the namespace `TABS`, no build step. A service worker (`sw.js`) keeps only the application's own files in a cache named `tabs-<fingerprint>` and drops only caches of that prefix, so that another application on the same address keeps its own.

## Copied from ContractMgr2 (namespace and texts only)

`app/js/theme.js`, `row-link.js`, `return-to-core.js`, `sw-register.js`, `version.js`, `build.js`, `ui/html.js`, `ui/dialog.js`, `ui/who.js`, `ui/detail-panel.js`, `app/css/app.css`, `toast.css`, `serve.js`, `tools/stamp.js`, `tools/bump.js`, `vendor/smol-toml/`, `uat/uat-checklist.html`, `strictdoc_config.py`, the Pages workflow and the tests of each.

## Changed

| File | Change |
|---|---|
| `ui/router.js` | TABS's routes |
| `ui/folders.js` | no WABS folders |
| `ui/forms.js` (M4, M8) | `changes(form)`: the fields changed since the form was drawn; `putBack(form, changes)`: into the same form drawn again |
| `ui/errors.js` | a conflict may be overwritten only when it says `overwrite: true` (without it ContractMgr2 allows it); `blocked` with `changed` draws the page again, as `busy` does, and both keep what was typed; the links are to tasks, lists and people |
| `ui/pages/shell-pages.js` | TABS's titles and texts; at most 500 problems on the page |
| `ui/table.js` (M4) | only `paginate` and `pager`; sorting and searching are `domain/tasks/filters.js` |
| `ui/pages/people.js` (M4) | without the grid that edits cells; the last column counts the open tasks of a person |
| `ui/pages/settings.js` (M4) | the organisation and time zone, the reminder defaults, the roles and the folder |
| `ui/drag.js` (M5) | the pattern of `scope-dnd.js`: the drop fills and presses a hidden button (`#drop-move`) whose action calls the service. Listeners are on the view and go with it (`mount`), one item is dragged, and the place in a column counts |
| `tools/smoke.js` (M5) | from `tools/visual/run.js`, only the driving of Chrome |
| `app/css/tasks.css` (M4) | new: the pages of tasks, with the colours of `app.css` |
| `toast.js` | a toast may hold one button (Undo), and then stays ten seconds |
| `main.js` | the frame is ContractMgr2's. Added: `ctx.seen`, `fill`, `errors` and `now`; `ctx.done` with a button; "Put back what I typed"; questions before what is typed is lost; the count beside Today; the entry of the menu marked; the "working" sign, and boxes that wait their turn; the focus and quick add kept when a view is drawn again. An action that ends after the person left its view does not take them back. Left out: pictures, `shell.invoke`, `shell.settled` |
| `sw.js` | TABS's files; only `tabs-` caches are deleted |
| `serve.js` (M8) | port 8438; `.ics` served as a calendar; links are not followed; a path that begins with `//` and a port that is none are refused |
| `.github/workflows/pages.yml` (M8) | the actions named by commit; its test (`tests/pages-workflow.test.js`) compares everything a job may do |
| `ui/html.js` (M8) | `attr` refuses `style` and `srcdoc`; `srcset` and `poster` are checked as `src` |
| `shell.css` | without the rules of tenders and journals; the menu wraps on a phone, toasts are below the menubar |
| `storage.js` (Gate A) | a file that is not UTF-8 gives no text and `notText`, instead of a text with U+FFFD in it; a write that succeeded is not reported as failed when the time of the file can't be read after it |
| `util.js` | `isTime`, a time of the day HH:MM; `instantOf` refuses a moment whose year in UTC is not 1 to 9999 (Gate A) |
| `toml-io.js` | the schemas: `settings` and `people` as ContractMgr2's, `lists` and `task` new. Two field types added, `time` and `strs` (a list of texts, with a fixed set of values, a pattern or a maximum length); `money`, `ids`, `imap`, `rows`, maps of fixed keys and pictures left out. An `inline` table reports what is wrong inside it, and is then left out whole. The writer also refuses a choice, a list of texts or a number the reader would refuse. `roleOf` ignores the files of ContractMgr2 and an unknown file at the top; `copyOf` also looks inside `tasks/`; a file named literally `<id>.toml` is not taken for a task |
| `toml-io.js` (Gate A) | a table that is absent reads as nothing (`repeat` is null), not as a table of empty fields; the writer refuses a property that is not a field; the browser's `.crswap` file is ignored; completions have a full order; Windows line endings are not part of a text; an id that looks like a day is not taken for one where it is a key; the writer refuses a moment that does not exist, a key that is not valid, an id used twice and what is not text; at most 100 errors and 100 warnings a file |
| `model.js` (Gate A) | a reference into a file read only in part is not reported |
| `services/common.js` | messages in English, no money; the checks of a day, a time, a whole number, a checkbox and a choice. A text (and a name) sent back exactly as it is stored is kept even when it breaks a rule: ContractMgr2 keeps it only when the browser changed it |
| `services/settings.js` | only the fields given are changed; an empty change of roles is refused |
| `services/people.js` | from the people and titles of `lookups.js`. The titles stay as they are when a person is saved; deleting also looks at tasks and roles, and is refused in a folder ContractMgr2 uses |
| `repo.js` (M3) | a save is refused while its folder has a problem of its own (`Tasks` for `tasks`, a file named `tasks`) |
| `repo.js` (Gate B) | `seen(kind, id)` and `save(changes, {seen})`: a form's save is compared with the text it was drawn from. A problem of the folder that appeared since the last reading stops a new file too |
| `services/common.js` (Gate B) | `given` (a field given as `undefined` is not), `lookup` (a record whose file is not understood is not "gone"); a role must be a text; `existing` takes the repository and the kind |
| `repo.js` (Gate B) | "overwrite" never writes over a file that is no longer understood, nor over a file of many records (`settings.toml`, `people.toml`, `tasks/tasks.toml`): the conflict says `overwrite: false`. Nothing is saved to a name another file has in other capitals |
| `toml-io.js` (Gate B) | a file of the application in other capitals (`People.toml`) is said to be that, not a copy |
| `toml-io.js` (Gate C) | a file that holds nothing is read with `empty: true`, so that `model.js` does not take it for the task of its name |
| `ui/dialog.js` (Gate B, M8) | `conflict(text, false)` offers only to reload; `close()` ends an open question without an answer when its page is left |
| `model.js` (M3) | `remind_at_given`: the hour as the file gives it, so that a save of the lists does not write the default |
| `repo.js` | walks `tasks/` and `tasks/items/`; a file where a folder should be is reported; no pictures; the lock is `tabs-save` |
| `toml-io.js` (M7) | a file with git's merge marks is reported and blocked; a line of a text that looks like one is written with its first character escaped (SYN-0002) |
| `ui/pages/settings.js`, `serve.js`, `pages.yml` (M10) | the licence and the source in Settings; the licence is served and published as `LICENSE.txt`. ContractMgr2 has no such notice to copy |
| `main.js` (M7) | the folder is read again each minute, standing aside while the person is busy; an action waits for a reading under way; a failed reading is said once. Since M10 also while the page is hidden, which ContractMgr2's `main.js` does not do: there the reminders need it. A hidden page reads even with the keyboard left in a box, and only the drawing waits; what changed is kept (`tell`) and said when the page is seen (`seenAgain`) |
| `ui/detail-panel.js` (M11) | `wire` takes a `guard`, asked before the panel is closed, shows another item or is given up for pages: the box of a journal in it may hold something typed |
| `domain/days.js` (M6) | `plain`, a day as people read it ("Fri 8 Jan 2027"), from `task-views.js`: the worker needs it too |
| `ui/folders.js` (M6) | its IndexedDB code is now `idb.js`, shared with the alerts |
| `main.js`, `ui/folders.js`, `ui/who.js`, `ui/errors.js`, `storage.js`, `tools/gen-example.js` (M9) | restricted folders: attach, detach, reopen and their states; `canEdit`; the question of a move; `demoStorage` takes a name; the example has a restricted folder |
| `repo.js`, `toml-io.js` (M11) | the journals of the tasks: `note` in a change of `save`, `journal`, `changeJournal`, `removeJournal`, `unnoted`; the kind `journal` and the role of that name |
| `repo.js`, `workspace.js` (the review of the journals in ContractMgr2, its Gate A) | a save refuses the kind `journal` (TSK-0023); `removeJournal` asks the folder for the task; the rule of capitals (STO-0042) holds for journals, also for the one a move takes away; a reason kept is not lost when a lost write is settled |
| `repo.js` (M6) | `saveCalendar`; `_locked`, the wait for the other tabs, taken out of `save` |
| `model.js` (M9) | `build(files, folders)`: the files of several folders. Beside the records: `folderOf` (which folder each task and list is of), `listsOf`, `twins`; `place`, `folderOf` and `pathOf` name a file of the model. With one folder nothing is different |
| `sw.js` (M6) | loads the rules of the alerts, and answers `periodicsync` and `notificationclick` |
| `domain/days.js` | one formatter is kept for each time zone: the alerts of 5 000 tasks ask for the clock thousands of times (M2) |
| `domain/names.js` | only `lower`, `upper`, `name_key`, `compare_icu` and `compare_lower_icu`; `domain/case-data.js` holds the two tables of `collation-data.js` they need |
| `tools/gen-example.js` | one folder, no pictures |

## New

`index.html`, `app/js/model.js` (ContractMgr2's shape: the same names for settings, titles, people, problems, blocked, unread, refs; the rules of lists and tasks are TABS's), `example/`, `manifest.webmanifest`, `tools/gen-icons.js`.

### Several folders as one (`app/js/workspace.js`, M9)

The services work over it, or over a plain `Repo`. The shell opens it when a restricted folder is attached (below, "Restricted folders in the shell"); the alerts take what is particular to it ("Alerts of restricted folders"), and the pages ("Pages with restricted folders").

`Workspace` has the members of `Repo` and holds one `Repo` for the base and one for each restricted folder; `repo.js` is unchanged. One storage for all was rejected: `repo.js` treats a folder that is gone as everything gone, so a restricted folder that was disconnected would have closed the base.

- **The joint model** is built by `model.js` from the files of every folder that can be used. The folder of a record is kept beside the records (`m.folderOf`), never in them: the writer refuses a property that is not a field.
- **Names.** A file of a restricted folder is `<label>: <path>` in problems, `m.blocked`, `repo.files`, `hold`, `seen` and errors. Code asks `model.pathOf(m, kind, id)` and does not take that name apart. The label is the folder's name on one line, at most 60 characters, numbered when two are alike.
- **An object made from it.** The page runs a service again, after "Overwrite", on `Object.create(repo)` with its saves forced. Every member that changes the workspace works on the workspace itself (`this.own`), so the queue and the model are never those of such an object: a move made through one left the workspace with the model of before it, and the next save went to the old folder ([Gate C](Gate%20C%20Review.md)).
- **Which copy is the task.** A task found in more than one folder is of a restricted one, and of two restricted ones of the folder whose lists have the lowest id (without lists, whose tasks have the lowest ids; the first by name only when both hold the same tasks): what the folders hold, not the order a device attached them in. A file that holds nothing owns no task.
- **States.** `folders()` gives `open`, `read-only` or `unavailable`, with a reason: `failed`, `empty` (it had files), `own` (it has `settings.toml` or `people.toml`), `clash` (a list id of another folder). A folder lost after it was read keeps what was read, and refuses writes. One the application itself left with no file is not lost: `had` follows its own writes. A folder failing never makes `load` or `refresh` fail; the base failing does, as before.
- **A folder that does not answer** (STO-0057, M10). A call to a share that hangs can't be taken back, and `Repo` keeps its own queue, so a restricted folder is never read into the repository that is shown: `read` fills a copy, and `take` puts it in its place, always in a turn of the workspace's queue. `inTime` waits up to `limit` (30 seconds). After that the folder is `silent`: each later `readFolder` takes what came meanwhile and asks again, one call at a time, without waiting. What came late can be old, and a service that reads the folders before it decides trusts them, so it is read once more, in time, before the folder is available. A reading with `hold` (a save under way) takes nothing late. The base, a save and a move have no limit: a write that was given up might still be done. ContractMgr2 has one folder and nothing of this to copy.
- **One gate for what is written** (`guard`, SEC-0008; made whole in [Gate C](Gate%20C%20Review.md)). `save` and `move` refuse, before the first write: a list of another folder; a task of another folder (only `move` takes it there); a task in a list that is of another folder or not known; a new link to a task of another restricted folder or to one that is not known; anything but lists and tasks in a restricted folder. `saveCalendar` refuses when the folder is not said. What the file already had stays. The services explain the same rules to the person; the gate holds when one of them, a page or an undo is wrong.
- **The copy of a task** (a remove, with `folder`, of a task the model has in another folder) is removed only after the task itself was read again where it is kept and found as it was (`_whole`): a folder lost after it was read, or a file deleted there since, would leave the copy as the last one.
- **One folder attached twice** can't be told from two folders by what they hold. After a copy is removed, and after the old file of a move is, the file that must be left is looked for (`_still`); found gone, it is written again and the error says that the two may be one folder (STO-0052). The shell must also refuse to attach a folder that is the base or one already attached (`isSameEntry`, row 3).
- **Changes of several folders** are written in order, one save for each run of the same folder. What each folder must allow is asked before the first; a refusal after a folder was written is `partial`.
- **Moving a task** (`move({id, from, to, data}, {seen, base})`, TSK-0013), the one save that writes the same task in two folders. A folder has no transactions, so the order is what protects the task: the old file is compared with what was read, the new one is written and read back, and only then is the old one removed. If it can't be removed, the new one is taken back (or put back as it was, when a stopped move had left it), but only after the old one was seen to be still there; if both are gone it is written again, straight to the storage, as the folder may be left with no other file. The storage reads a folder that is no longer there as a file that is not, so "gone" is believed only of a folder that can still be listed. A change made elsewhere meanwhile is a `conflict` that can only be reloaded. A task that others link to from outside the restricted folder it would go to is refused here too. What can't be put right is `partial`: the task may be in both folders, never in none. A conflict never offers to overwrite. `_serial` keeps the queue on the object it is called on, so `move` is called on the workspace itself and never on an object made from it.
- **Read only.** The browser does not say it beforehand: a write refused with `NotAllowedError` marks the folder until `retry`.

### The rules of tasks (`app/js/domain/tasks/`, M2)

Pure: they are given the model, the moment and the person, and change neither the page nor the folder.

| File | Namespace | Decides |
|---|---|---|
| `recurrence.js` | `TABS.recurrence` | the next date of a repetition, and the task as it is once completed (`complete`); the services of M3 save what it gives |
| `status.js` | `TABS.taskStatus` | open, overdue, due today; the moment a task is due; whose a task is |
| `alerts-plan.js` | `TABS.alertsPlan` | every alert (`plan`, plain data the worker can keep), what to show now and when to look again (`check`), what waits and what is coming, and the device's memory of what was shown, put off and dismissed |
| `ics.js` | `TABS.ics` | the calendar file, with the rules of the time zone worked out from the browser's own data; `without(text, id)`, the same file without one task |
| `quick-add.js` | `TABS.quickAdd` | the fields of a task from one line of text |
| `filters.js` | `TABS.taskFilters` | the views, search, filters, sorts and groups |
| `board.js` | `TABS.taskBoard` | the columns, and the new positions when a record moves (`place`, for lists too) |
| `calendar.js` | `TABS.taskCalendar` | the weeks of a month, the tasks of each day, moving to a day |
| `demo-dates.js` | `TABS.demoDates` | the example's dates moved to today, for the demonstration (STO-0046) |
| `journal.js` | `TABS.taskJournal` | what a save changed in a task, as the lines of its journal (`changesOf`), and how a journal is joined with another (`join`) and shown (`rows`) (M11) |
| `links.js` | `TABS.taskLinks` | the `[[kind:key]]` of the notes, as pieces and targets; no markup |

A moment is always compared as UTC text to the second; a day is always that of the organisation's time zone.

### The journal of a task (M11, TSK-0016 to TSK-0022)

A file of its own, `tasks/journal/<id>.toml`, as the owner decided, and not a list inside the task's file as ContractMgr2's journals of contracts are: the task's file keeps its format, so other versions go on writing it, and two people who change one task in two git clones merge the task cleanly.

- **What changed is compared, not told.** A change given to `repo.save` may carry `note(before, after)`; `before` is the task as the folder had it at the moment of writing, `after` as it was written, so after "Overwrite" the journal says what was really replaced. `changesOf` compares the two versions, and a test fails when a field of the task is neither noted nor in `SILENT`.
- **The task first, then its journal**, under the same lock and in the same turn of the queue. The journal is read then, the lines are added, and it is written: read and written in one go, it is never in conflict, so it is not in `repo.files` and has no "seen".
- **It never makes a save fail.** What can't be written waits in `repo.unnoted` and is tried again with each save and each refresh; only what the journal does not have yet is added then, as a write may fail after it was done, and only while the file of the task is there, so that a task deleted elsewhere gets no journal again (Gate D). A restricted folder is read into a copy that may end late, so there the workspace has the lines written in its own turn, and carries them from one reading to the next. The shell says it above every page for as long as it waits (`paintUnnoted`). The alternative, the journal first, could note what was never saved.
- **Known by name, not read** (`roleOf` gives `journal`): `repo.journals` holds the ids, `model.js` warns of those without their task, `repo.journal(id)` reads one.
- **No action says what it did.** `services/tasks.js` gives every task it saves its `note` (`services/journal.js`, `noteOf`). The entries people write go through `repo.changeJournal`, which first sees that the task is still there.
- **It goes where its task goes** (TSK-0020). `ws.move`, and `ws.save` that removes a copy, are told what becomes of the journal, 'with' or 'without', and do it in the same turn of the queue: both journals are read before anything is written, the task moves, the journal is written and read back, and the old one is removed if it is still what was read. The workspace holds the rule whatever the service says: out of a restricted folder nothing said is a refusal when there is a journal that holds something (a file with nothing in it is not asked about, and goes: Gate D), and 'without' leaves only the line `folder`, without its values. A failure after the task moved is the RepoError `journal`, which the service tells as `JournalLeft`, after it has seen to the calendar.
- **What [Gate D](Gate%20D%20Review.md) added.** A journal says nothing of its folder: a write of one that the browser refuses does not make the folder "read only" (`_toldOfJournal`), a `tasks/journal` that can't be listed is a problem and not a failed reading (`_scan`), and `ws.journal` refuses at once a folder that can't be read, so that nothing waits for it. A task whose write failed is read back: found as it was to be written, it is noted; one that can't be read then waits in `repo.unsure` and is looked at once (`_settle`), by the next reading, which asks the folder itself since a reading may keep a file as it was read before, or by the next save of that task, which would else note the same change again. Lines that wait for a task of the base follow it into the restricted folder another tab moved it to (`ws._noteAgain`; the base is read "quiet" for that, and they are dropped if that folder can't be read just then), and those of a task that left a restricted folder are dropped, as whether its journal went along was another person's answer. While `people.toml` can't be read, a line names who the page said acts.
- **A copy in a restricted folder asks too**, which the plan did not have: joining its journal to the task of another restricted folder shows it to others, as a move does.
- From ContractMgr2: the name of the author kept beside the id (`author_name`), changes apart from entries, and the order of its `rows`. Its entries are formatted text with pictures and todos; these are plain text, as the notes of a task.

- **On the page** (`ui/pages/journal.js`, TSK-0021, TSK-0022). The section is drawn with the task and filled when the journal was read. The last five readings are kept in that file, the one place of a page that holds a state: a view drawn again shows at once what it showed, and a deletion gives the service the entry as the person saw it, by the number of the reading it was drawn from. An answer that comes after that of a later question is dropped. The page of an entry (`tasks:journal`) keeps the entry its form was drawn from, and starts from the newer one only after the person was told of it.
- **What is typed in the box is not a form of the record**: it says so with `data-apart`. The view is drawn again around it, and the folder goes on being read, where a form of a record that was changed keeps the page as it is (`apart` in `main.js`).

### What a person does (`app/js/services/`, M3)

The only code that writes. Each function is `(repo, actor, …)`, with `actor = {person, role}`, and returns what was saved. A field that is not given, or given as `undefined`, stays as it is. The saves of forms take one more argument, `seen`: the text `repo.seen(kind, id)` gave when the form was drawn, so that the save is compared with what the form showed and not with what was read since (STO-0045). A refusal throws and writes nothing: a `ServiceError`, whose `name` says the kind (`FormError` with the messages of each field, `Forbidden`, `NotFound`, `InUse` with the records in `blockers`, `Unreadable` with the files in `paths`, `ReadFailed`, `TaskError`, `SettingsError`), or a `RepoError` (`conflict`, `blocked`, `stale`, `write`…). The one exception to "writes nothing" is `partial`: a move on the board that renumbers neighbours writes the moved task first, and says which files were saved if the disk fails after it; and a move to another folder may leave the task in both. `CalendarLeft` and `JournalLeft` say that the task was moved or deleted, and what of it was left behind.

| File | Functions |
|---|---|
| `tasks.js` | `save_task`, `move_to_folder`, `remove_copy`, `quick_add`, `complete_task`, `undo_complete`, `reopen_task`, `check_item`, `move_task`, `move_to_day`, `delete_task` |
| `journal.js` (M11) | `add_entry`, `edit_entry` (the entry says who corrected it last, `edited_by`, as an administrator may correct that of another person), `delete_entry`, `may_change`; for `tasks.js`: `noteOf`, `movedNote`, `leaving` |
| `lists.js` | `save_list`, `move_list`, `delete_list`, `save_defaults` |
| `people.js` | `save_person`, `save_title`, `delete_person`, `delete_title` |
| `settings.js` | `save_settings`, `set_roles` |
| `alerts.js` | `calendar` (the text), `save_calendar` (`tasks/calendar.ics`, through `repo.saveCalendar`, as it is no record) |

- **What changed meanwhile.** A save that chooses a link to another record, and every delete, reads the folder again first. The file being changed is still compared with the text its form was drawn from, so a change made elsewhere is asked about, never lost. An action of a row (a tick, a move, a delete) is compared with what the page showed and refused if it changed (`C.unchanged`, STO-0047): made again on the newer record it would be another action, such as completing a repeating task twice.
- **Files not understood.** A list or a person is not deleted while a file that may name them can't be read whole. A task is: a link to a task that is gone is only a warning.
- **Undoing a completion** needs what `complete_task` or `move_task` returned in `undo`: the text of the task's file before and after. The page keeps it, so it ends when the page closes; it is refused once the task has changed, and what it gives back is read as any file of the folder is before it is written.
- **Overwriting after a conflict.** The page runs the same service again on a repository whose saves are forced, only when the conflict says `overwrite: true`. A move on the board reads its neighbours again first, so "overwrite" there concerns the task moved and no other.
- **Several folders (M9).** The services take paths from `model.pathOf` and `fileOf`, so they are the same for one folder and for many.
  - *Where a task is kept:* the folder said (`fields.folder`), else that of the list chosen, else where it is; a new one, the base. When that changes, `save_task` checks every field and then refuses with the name `Moving` and `error.move = {from, to}`; the page asks, and calls again with `fields.move` equal to `to`. That is a question, not an error.
  - *Links:* a link given, and in a move also those the task has, may name only its own folder or the base; a task linked from outside the restricted folder it would go to is `InUse`. Leaving a restricted folder, a link the task has to a task that is not found is refused as well: that task may be of the folder, with its file away for a moment, and its id would be read by everybody.
  - *A task in two folders:* it can't be deleted, and is moved only onto a copy that says the same. `remove_copy` removes the other copy; when a field but the list and the position differs, only with the *print* of the two as `compare_copy` gave them to the page that showed them.
  - *Lists and calendars* are of a folder: `fields.folder` for a new list, the last argument of `save_calendar`. A file not understood holds back a list or the calendar of its own folder only; a person, in any folder, and also while one is unavailable (`C.needFolders`).
  - *Quick add* refuses a list it does not understand while a restricted folder is attached, unavailable ones too, and returns `folder` for the page to say. While the lists of an attached folder are not known (nothing of it was read, or it can't be joined) it adds nothing that names a list: the one meant may be of that folder. A tag is spelled as the base and the task's own folder spell it.
- **`next.skipped`** says how many dates of a repetition were passed over; `quick_add` returns `unknown`, what it did not understand. The pages must show both.

### Alerts (`app/js/`, M6)

| File | Where it runs | Does |
|---|---|---|
| `alerts.js` | the page | looks for what came due at its moment, at every change, on focus and each minute; shows a toast to who looks at the page and a notification to who does not; the number on the icon |
| `alerts-device.js` | the page and the worker | what this device keeps, what a notification says, and `claim`, which decides and notes in one step what is shown |
| `idb.js` | the page and the worker | a small store in IndexedDB (`tabs`, `kv`); `ui/folders.js` uses it too |
| `sw.js` | the worker | the buttons of a notification (`notificationclick`), and what came due while no page is open (`periodicsync`) |

- **One decision.** The worker loads the same `alerts-plan.js` with `importScripts`, so there is no second copy of the rules. `tests/sast.test.js` holds it to fixed files of the application.
- **Shown once.** `claim` reads what was shown, decides and writes it in one IndexedDB transaction: of two tabs, or a tab and the worker, only one shows an alert. When nobody would see it (hidden, notifications not allowed), nothing is noted and it waits.
- **What waits is not what was shown.** An alert counts under the bell until the person deals with it, so a notification nobody saw is not lost.
- **Kept in IndexedDB:** `alerts:<folder>` (this device's choices and memory) and `alerts` (the coming ones, for the worker; only once notifications are allowed). The demonstration keeps its own in the page.
- **Plugged into ContractMgr2,** these files come with the pages: `main.js` creates the alerts with `TABS.alerts.create(env)` and gives them to the pages as `ctx.alerts`; the handlers at the end of `sw.js` go into its worker.

### Alerts of restricted folders (M9, ALR-0014 and ALR-0015)

All is kept under the key of the base. An alert of a restricted task has `folder`, the key of its folder; without restricted folders nothing differs.

- **From when it was attached.** `state.folders[key]` is to a folder what `state.since` is to the device, and `momentOf` uses the later. An alert already shown is not dropped by it: its task was moved there.
- **Away is not gone.** While an attached folder shows nothing (`!shown`), `claim` gets no `all`, so nothing is pruned, of any folder; `tidy` leaves its notifications; `snapshot` carries its alerts over from the one before. They are not carried over when the person, *whose* or *before* changed meanwhile (`rechosen`), since whose they are can't be worked out again.
- **Detached.** The next snapshot has only what is attached. `keepSnapshot` checks, just before it writes, that the plan is still the current one: a look that began before the detach would put the titles back. A notification of several tasks may name one of them, so it closes.
- **The calendar a task leaves.** After a move (and after `remove_copy`) `services/tasks.js` takes the entries of the task out of `tasks/calendar.ics` of that folder with `ics.without`. The file is not made again: that would need every file of the folder to be understood, and would change what the person did not ask for. `repo.saveCalendar` takes a function for this, called with what the file holds, under the same lock. When it fails the task has moved, and `CalendarLeft` says that the calendar still has it.

## Restricted folders in the shell (M9)

- **Which repository.** `open()` makes a `Workspace` when the folder has restricted folders remembered, else a plain `Repo`, as before M9. Attaching the first one replaces the `Repo` by a `Workspace` over the same storage; detaching the last goes back to `workspace.base`. `use(repo)` is the one place that does it: it gives the repository to the alerts, draws the page again, and forgets what was offered or typed. An Undo made while a folder was attached would, over a plain `Repo`, write its task in the base.
- **What is remembered** (`ui/folders.js`, STO-0053): the entry of the base in IndexedDB has `restricted: [{key, name, handle, had}]`. It is changed with `change(key, fn)`, in one step, since another tab may attach one too; `remember` and `reopen` carry it over. `had` is noted each time the menubar is drawn, only for a folder that can be used: one that could not be read is not one without files.
- **Attaching** (`attach`): `place()` compares the handles (the base, one attached, one inside the base), then the workspace reads the folder and says what else forbids it (STO-0051). One that comes out unavailable is detached again, so nothing half attached is kept.
- **Permission** (STO-0054): the click that reopens the base then asks for each folder in `prompt`. If the browser wants a click for each, that folder is unavailable with the reason, and "Try again" is that click. Nothing depends on one answer being enough for all.
- **States** (`paintFolders`, `#folder-states`, UI-0038): drawn with the menubar and after every reading, only when the text changes, so that its button keeps the keyboard. A state that changes without any file changing (`refresh().folders`) draws the view again too, since what may be changed is another; `shell.stale` keeps that for later while the person is busy.
- **A move is a question** (TSK-0013): `errors.describe` gives `{show: 'move', to}` for `Moving`; the shell asks, and calls `fn(repo, to)` again with the folder agreed to. A service that asks once more is shown as a refusal.
- **A folder that was moved** is detached and attached where it is now. Choosing another place for one attached was left out: that it is the same folder can't be told from its handle.

- **Other tabs** (`follow`, STO-0056). The browser's list of folders is what the tabs share. Each reads it again (`FOLDERS.attached`) in `refreshNow`, before a look at the alerts (`env.follow` of `alerts.js`, for a hidden tab looks too) and in `run`, before the service: there without drawing, since the form being sent is on the page. One reading at a time (`shell.following`), and none for a minute after one the browser did not answer. `shell.apart`: the browser could not keep what this tab did, so its list is not followed. A `BroadcastChannel` was not used: a frozen tab misses the message.

## Pages with restricted folders (M9)

- **`ctx.canEdit(record)`** decides the controls of a task or a list (UI-0037); `ctx.can.edit` is left for what makes a new one.
- **Where a thing is** comes from `model.folderOf`, never from a field: `TV.folderBadge`, `listLabel`, `folderWords` (`ui/pages/task-views.js`). With no restricted folder they give nothing, so the pages are as before (UI-0039).
- **The form of a task.** With folders, "No list" is a choice of each folder, with the value `in:<key>` (no id holds ":"), and `fieldsFrom` turns it into `folder`; a list says its folder by itself. The action `kept` rewrites "Kept in…" when the choice changes. The value the form shows is always among the choices, also when its folder can't be written any more: a select with no matching option shows, and sends, its first one, which is the data folder (M9 audit, 1). `F.putBack` adds the option too.
- **The filter by folder** is `folder` in the address: a key, or `-` for the data folder. One that is not attached is not looked at.
- **Two copies.** `shell-pages.js` draws what differs from `compare_copy` and sends back its `print` with the button. It asks for `services/tasks.js` when it draws, as that file is loaded after it.
- **A row's action** is compared with the file the view was drawn from: `repo.seen(kind, id, files)`. `Workspace` needs the model to find the file among them; until row 5 it did not take it, and ticking or dragging a task failed with a restricted folder attached.

## How a page is built

A page is an object in `TABS.pages`, under the name of its route in `ui/router.js`; without one, the shell shows a placeholder. It holds no state and never writes: it draws `ctx.model` and calls a service through `ctx.run`.

| Member | What it is |
|---|---|
| `title(ctx)` | the title of the window |
| `render(ctx)` | the markup, made with `html` of `ui/html.js`, which escapes every value |
| `actions` | name → `async (ctx, element, event)`, for `data-action="name"`: a click on a button or link, a change of a box or select. `data-confirm="question"` asks first |
| `forms` | name → `async (ctx, values, form)`, for `<form data-form="name">` |
| `mount(view, ctx)` | for a page that wires its own markup, or reads what the model does not have; also in the side panel. Returns what undoes it, or `{undo, read}`: `read` is called after a reading of the folder that did not draw the view again |

What `ctx` gives:

| | |
|---|---|
| `model`, `repo`, `route`, `actor`, `now`, `today()` | what to draw, and who acts |
| `can.edit`, `can.admin` | the only test of what to show. A page the role may not open returns `TABS.pages.forbidden.render(ctx)` |
| `canEdit(record)` | whether this task or list may be changed: the role, and that its folder can be written (UI-0037). For a new one, `null` |
| `folders`, `canAttach` | the restricted folders attached, as `workspace.folders()` gives them (`[]` without any), and whether one can be attached here |
| `seen(kind, id)` | the text of the file the form is drawn from. Ask for it in `render`, and give it to the save with the same words; asked for only when the form is sent, it throws |
| `shown(kind, id)` | the text of the file the view was drawn from. An action of a row gives it to the service as the last argument (`complete_task`, `reopen_task`, `check_item`, `move_task`, `move_to_day`, the deletes) |
| `fill(name, stored)`, `errors(name)` | the values and messages a form shows: the record's, or what was typed when it was refused |
| `run(fn, {form, values, fields, keep})` | calls `fn(repo)` and shows any refusal. A task that would go to another folder is asked about first, then `fn(repo, to)` is called: give `to` to the service as `move`. Gives the result, or `false` when it was refused |
| `done(text, hash, tag, {label, run})` | the confirmation, the view to go to (none: this one, drawn again) and what it may offer, such as Undo; `run(ctx)` receives a new `ctx` |
| `href`, `withQuery`, `back`, `backTo` | addresses |
| `alerts` | the alerts of the shell (`app/js/alerts.js`): `view()`, `dismiss`, `snooze`, `choose`, `ask`, `test`, `download`. Only the page of alerts uses it |

```js
render: function (ctx) {
  var t = ctx.model.task.get(ctx.route.params.id);
  ctx.seen('task', t.id);
  return F.form({ name: 'task', fields: FIELDS, values: ctx.fill('task', t), errors: ctx.errors('task') });
},
forms: { task: async function (ctx, values) {
  var id = ctx.route.params.id;
  var ok = await ctx.run(function (repo) { return S.save_task(repo, ctx.actor, id, values, ctx.seen('task', id)); },
    { form: 'task', values: values, fields: F.names(FIELDS) });
  if (ok) ctx.done('Saved.', ctx.backTo('#/tasks'));
} }
```

- **`values` in `run` are those of the form as sent**, not what the page made of them: they are what the form shows again.
- **Several forms on a page** (Settings): give each its own `data-form`, and its name to `run`, so that the shell knows which one is done and keeps what is typed in the others.
- **A filter** is `<form data-form="table-filter">`: the shell puts its fields in the address.
- **`keep: true` in `run`** keeps what was typed after any refusal, also one after which the view is drawn again: for a long text.
- **A box beside the record** (an entry of its journal) has `data-apart` on its form: something to lose, but no reason to leave the view as it was.
- **Quick add** has `data-keep` on its form: it is not something to lose, and it survives the view being drawn again. Empty it with `form.reset()` once the task is added.
- **Give an `id` to what may have the focus** when the view is drawn again (the button that completes a task), so that the keyboard stays there.
- **Today** must list what the menubar counts: overdue or due today, `taskStatus.concerns(…, 'mine')` (UI-0031).

The pages: `task-lists.js` (Today, Upcoming, Overdue, Done, Tasks), `task-form.js` (a task, new, edit), `journal.js` (the journal of a task, and the page of an entry), `task-views.js` (what they share: dates, rows, quick add, filters, the tick and Undo), `board.js`, `calendar.js`, `lists.js` (with tags), `people.js` (with titles) and `settings.js`. The form of a task has flat values (`check_text_<id>`, `rem_n_<id>`, …; a new row is `n_<number>`), so that a refused form keeps what was typed. What was not changed is given back to the service as it is stored (STO-0040).

## From the folder to the page

1. `storage.js` lists, reads and writes files: a chosen folder, a read-only list of files, or memory (the demonstration and the tests).
2. `repo.js` reads every file TABS uses, keeps the text it read, and is the only way to write: it refuses a file changed elsewhere, one with an error, one too large, and a save built from an old model.
3. `toml-io.js` turns a text into a record and back, by the schemas declared in it ([Data Format](Data%20Format.md)). What it does not understand it reports, and the file is blocked.
4. `model.js` indexes the records, derives the other side of each relation and the tags, and checks the rules between fields and between records. It changes no record; each load, refresh or save builds a new model.
5. The pages read `repo.model`; the services build new data and call `repo.save`. The shell draws the page again after each save, and when the window gets the focus and the folder changed.
