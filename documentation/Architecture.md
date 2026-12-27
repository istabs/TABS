# Architecture

As built (M1). The intended design is in [PLAN.md](../PLAN.md).

A static page: HTML, CSS and classic scripts in the namespace `TABS`, no build step. A service worker (`sw.js`) keeps only the application's own files in a cache named `tabs-<fingerprint>` and drops only caches of that prefix, so that another application on the same address keeps its own.

## Copied from ContractMgr2 (namespace and texts only)

`app/js/storage.js`, `util.js`, `theme.js`, `toast.js`, `row-link.js`, `return-to-core.js`, `sw-register.js`, `version.js`, `build.js`, `domain/days.js`, `ui/html.js`, `ui/forms.js`, `ui/dialog.js`, `ui/who.js`, `ui/detail-panel.js`, `app/css/app.css`, `toast.css`, `serve.js`, `tools/stamp.js`, `tools/bump.js`, `vendor/smol-toml/`, `uat/uat-checklist.html`, `strictdoc_config.py`, the Pages workflow and the tests of each.

## Changed

| File | Change |
|---|---|
| `ui/router.js` | TABS's routes |
| `ui/folders.js` | no WABS folders |
| `sw.js` | TABS's files; only `tabs-` caches are deleted |
| `serve.js` | port 8438; `.ics` served as a calendar |
| `shell.css` | without the rules of tenders and journals |
| `util.js` | `isTime`, a time of the day HH:MM |
| `toml-io.js` | the schemas: `settings` and `people` as ContractMgr2's, `lists` and `task` new. Two field types added, `time` and `strs` (a list of texts, with a fixed set of values, a pattern or a maximum length); `money`, `ids`, `imap`, `rows`, maps of fixed keys and pictures left out. An `inline` table reports what is wrong inside it, and is then left out whole. The writer also refuses a choice, a list of texts or a number the reader would refuse. `roleOf` ignores the files of ContractMgr2 and an unknown file at the top; `copyOf` also looks inside `tasks/`; a file named literally `<id>.toml` is not taken for a task |
| `repo.js` | walks `tasks/` and `tasks/items/`; a file where a folder should be is reported; no pictures; the lock is `tabs-save` |
| `domain/names.js` | only `lower`, `upper`, `name_key`, `compare_icu` and `compare_lower_icu`; `domain/case-data.js` holds the two tables of `collation-data.js` they need |
| `tools/gen-example.js` | one folder, no pictures |

## New

`index.html`, `app/js/main.js` (a small shell; it grows in M4), `app/js/model.js` (ContractMgr2's shape: the same names for settings, titles, people, problems, blocked, unread, refs; the rules of lists and tasks are TABS's), `example/`, `manifest.webmanifest`, `tools/gen-icons.js`.

## From the folder to the page

1. `storage.js` lists, reads and writes files: a chosen folder, a read-only list of files, or memory (the demonstration and the tests).
2. `repo.js` reads every file TABS uses, keeps the text it read, and is the only way to write: it refuses a file changed elsewhere, one with an error, one too large, and a save built from an old model.
3. `toml-io.js` turns a text into a record and back, by the schemas declared in it ([Data Format](Data%20Format.md)). What it does not understand it reports, and the file is blocked.
4. `model.js` indexes the records, derives the other side of each relation and the tags, and checks the rules between fields and between records. It changes no record; each load, refresh or save builds a new model.
5. The pages read `repo.model`; from M3 the services build new data and call `repo.save`.
