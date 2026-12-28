# Plugging into ContractMgr2

For whoever brings the tasks into ContractMgr2. ContractMgr2 has begun: on 2026-12-27 its `main` had the format of the tasks (T1) and the shell their pages count on (T2), and not yet the rules, services and pages of tasks. What it did of each point below is for its own documents to say. What holds today is checked by `tests/contractmgr2-compat.test.js` when `../ContractMgr2` is there.

## Before plugging in

- Both can use **one data folder**: ContractMgr2 ignores `tasks/`, TABS ignores ContractMgr2's other files (LNK-0002). Both declare `settings.toml` and `people.toml` alike and write the same text for them.
- They must **not be served from the same address**: ContractMgr2's service worker deletes every cache but its own.
- TABS refuses to delete a person in a folder that has ContractMgr2's records, because it does not read them.

- **Restricted folders** (M9) are not needed for the contracts. Without one attached, TABS works with a plain `Repo`, and the pages and services need only the members listed below. To give the tasks restricted folders in ContractMgr2 too, also bring `workspace.js`, the parts of `model.js` about several folders, the restricted entries of `ui/folders.js`, and attach, detach and follow from `main.js` ([Architecture](Architecture.md)).

## What to copy

| Copy | From | Notes |
|---|---|---|
| the rules of tasks | `app/js/domain/tasks/` | unchanged |
| the services | `services/tasks.js`, `lists.js`, `alerts.js` | unchanged |
| the pages | `ui/pages/task-views.js`, `task-lists.js`, `task-form.js`, `board.js`, `calendar.js`, `lists.js`, `alerts.js`, `ui/drag.js` | unchanged |
| alerts | `alerts.js`, `alerts-device.js`, `idb.js`, the handlers at the end of `sw.js` | [Architecture](Architecture.md), "Alerts" |
| the styles | `app/css/tasks.css` | |
| the schemas | `lists` and `task`, the folders and `calendar.ics` in `toml-io.js` | into ContractMgr2's `toml-io.js` |
| the rules across records | the parts of `model.js` about lists and tasks | into ContractMgr2's `model.js` |
| the requirements and tests | `requirements/`, `tests/` | ids kept |

The task files reach their helpers as `TABS.html`, `TABS.util` and so on. In ContractMgr2, a short script loaded before them sets `TABS.html = CM.html` and the like for `html`, `forms`, `router`, `table`, `detailPanel`, `util`, `days`, `names`, `tomlIo`, `model` and `services.common`, then registers `TABS.pages` in `CM.pages` and the routes in its router.

## What ContractMgr2's helpers lack

Since T2 only this is missing. Add it to ContractMgr2's files (from TABS's):

| File | Members |
|---|---|
| `model.js` | `place`, `folderOf`, `pathOf`, `fileOf` (M9: the name of the file of a record, and back). With its one folder, `folderOf` gives `''`, `place` and `pathOf` the path of `toml-io.js`, and `fileOf` that path with the folder `''`; `workspace.js` is not needed |
| `ui/who.js` | `canEdit` (M9). With one folder it is `can.edit` for every record |
| `services/common.js` | `MESSAGES`, `uniqueName`, `count`, `given`, `lookup`, `seenOf`, `unchanged`, `blank`, `int`, `oneOf`, `personLabel`, `actorId`, `isRecord`, and of M9 `needFolders`, `folderLabel` |

`errors`, `html`, `names`, `router`, `table` and `detail-panel` have the same members; their behaviour may still differ, so run the tests of the pages after aliasing.

## What the repository and the shell must take

1. **`repo.js`:** the task services count on four rules TABS's has ([Gate B Review](Gate%20B%20Review.md)): a file no longer understood is never written over (STO-0043), a file of many records is never written over whole (STO-0044), nothing is saved to a name another file has in other capitals (STO-0042), and a form's save is compared with the text the form was drawn from (`repo.seen` and the `seen` of `save`, STO-0045). Without STO-0044, "Overwrite" on `settings.toml` takes back a contract number given meanwhile. Also `saveCalendar`.
2. **Reading:** refresh each minute as `refreshNow` and `handling()` in `main.js` do (SYN-0001).
3. **Merge marks:** ContractMgr2's writer does not escape a line that begins with `<<<<<<<` or `>>>>>>>` (SYN-0002). Take TABS's writer with the check, or apply the check to `tasks/` only, or a journal entry with such a line would block its file.
4. **The page:** offer "Overwrite" only when the conflict says `overwrite: true` (ContractMgr2 does since 1.11.1). The task pages use what TABS's shell adds to `ctx` ([Architecture](Architecture.md), "How a page is built"): `seen`, `fill`, `errors`, `now`, `done` with a button, actions on a change of a box, and `alerts`; `main.js` and `toast.js` must take them.
5. **People:** once plugged in, ContractMgr2's own delete is used, and it must also look at the tasks assigned or linked to the person.
