# Architecture

As built (M1). The intended design is in [PLAN.md](../PLAN.md).

A static page: HTML, CSS and classic scripts in the namespace `TABS`, no build step. A service worker (`sw.js`) keeps only the application's own files in a cache named `tabs-<fingerprint>` and drops only caches of that prefix, so that another application on the same address keeps its own.

## Copied from ContractMgr2 (namespace and texts only)

`app/js/theme.js`, `toast.js`, `row-link.js`, `return-to-core.js`, `sw-register.js`, `version.js`, `build.js`, `ui/html.js`, `ui/forms.js`, `ui/dialog.js`, `ui/who.js`, `ui/detail-panel.js`, `app/css/app.css`, `toast.css`, `serve.js`, `tools/stamp.js`, `tools/bump.js`, `vendor/smol-toml/`, `uat/uat-checklist.html`, `strictdoc_config.py`, the Pages workflow and the tests of each.

## Changed

| File | Change |
|---|---|
| `ui/router.js` | TABS's routes |
| `ui/folders.js` | no WABS folders |
| `sw.js` | TABS's files; only `tabs-` caches are deleted |
| `serve.js` | port 8438; `.ics` served as a calendar |
| `shell.css` | without the rules of tenders and journals |
| `storage.js` (Gate A) | a file that is not UTF-8 gives no text and `notText`, instead of a text with U+FFFD in it; a write that succeeded is not reported as failed when the time of the file can't be read after it |
| `util.js` | `isTime`, a time of the day HH:MM; `instantOf` refuses a moment whose year in UTC is not 1 to 9999 (Gate A) |
| `toml-io.js` | the schemas: `settings` and `people` as ContractMgr2's, `lists` and `task` new. Two field types added, `time` and `strs` (a list of texts, with a fixed set of values, a pattern or a maximum length); `money`, `ids`, `imap`, `rows`, maps of fixed keys and pictures left out. An `inline` table reports what is wrong inside it, and is then left out whole. The writer also refuses a choice, a list of texts or a number the reader would refuse. `roleOf` ignores the files of ContractMgr2 and an unknown file at the top; `copyOf` also looks inside `tasks/`; a file named literally `<id>.toml` is not taken for a task |
| `toml-io.js` (Gate A) | a table that is absent reads as nothing (`repeat` is null), not as a table of empty fields; the writer refuses a property that is not a field; the browser's `.crswap` file is ignored; completions have a full order; Windows line endings are not part of a text; an id that looks like a day is not taken for one where it is a key; the writer refuses a moment that does not exist, a key that is not valid, an id used twice and what is not text; at most 100 errors and 100 warnings a file |
| `model.js` (Gate A) | a reference into a file read only in part is not reported |
| `repo.js` | walks `tasks/` and `tasks/items/`; a file where a folder should be is reported; no pictures; the lock is `tabs-save` |
| `domain/days.js` | one formatter is kept for each time zone: the alerts of 5 000 tasks ask for the clock thousands of times (M2) |
| `domain/names.js` | only `lower`, `upper`, `name_key`, `compare_icu` and `compare_lower_icu`; `domain/case-data.js` holds the two tables of `collation-data.js` they need |
| `tools/gen-example.js` | one folder, no pictures |

## New

`index.html`, `app/js/main.js` (a small shell; it grows in M4), `app/js/model.js` (ContractMgr2's shape: the same names for settings, titles, people, problems, blocked, unread, refs; the rules of lists and tasks are TABS's), `example/`, `manifest.webmanifest`, `tools/gen-icons.js`.

### The rules of tasks (`app/js/domain/tasks/`, M2)

Pure: they are given the model, the moment and the person, and change neither the page nor the folder.

| File | Namespace | Decides |
|---|---|---|
| `recurrence.js` | `TABS.recurrence` | the next date of a repetition, and the task as it is once completed (`complete`); the services of M3 save what it gives |
| `status.js` | `TABS.taskStatus` | open, overdue, due today; the moment a task is due; whose a task is |
| `alerts-plan.js` | `TABS.alertsPlan` | every alert (`plan`, plain data the worker can keep), what to show now and when to look again (`check`), and the device's memory of what was shown and put off |
| `ics.js` | `TABS.ics` | the calendar file, with the rules of the time zone worked out from the browser's own data |
| `quick-add.js` | `TABS.quickAdd` | the fields of a task from one line of text |
| `filters.js` | `TABS.taskFilters` | the views, search, filters, sorts and groups |
| `board.js` | `TABS.taskBoard` | the columns, and the new positions when a record moves (`place`, for lists too) |
| `calendar.js` | `TABS.taskCalendar` | the weeks of a month, the tasks of each day, moving to a day |
| `links.js` | `TABS.taskLinks` | the `[[kind:key]]` of the notes, as pieces and targets; no markup |

A moment is always compared as UTC text to the second; a day is always that of the organisation's time zone.

## From the folder to the page

1. `storage.js` lists, reads and writes files: a chosen folder, a read-only list of files, or memory (the demonstration and the tests).
2. `repo.js` reads every file TABS uses, keeps the text it read, and is the only way to write: it refuses a file changed elsewhere, one with an error, one too large, and a save built from an old model.
3. `toml-io.js` turns a text into a record and back, by the schemas declared in it ([Data Format](Data%20Format.md)). What it does not understand it reports, and the file is blocked.
4. `model.js` indexes the records, derives the other side of each relation and the tags, and checks the rules between fields and between records. It changes no record; each load, refresh or save builds a new model.
5. The pages read `repo.model`; from M3 the services build new data and call `repo.save`.
