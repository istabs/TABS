# Plugging into ContractMgr2

For whoever brings the tasks into ContractMgr2. ContractMgr2 has begun: its `main` has the format of the tasks (T1) and the shell their pages count on (T2), and not yet the rules, services and pages of tasks. What it did of each point below is for its own documents to say. What holds today is checked by `tests/contractmgr2-compat.test.js` when `../ContractMgr2` is there.

## Before plugging in

- TABS and ContractMgr2 can use **one data folder**: ContractMgr2 ignores `tasks/` as far as its own records go, TABS ignores ContractMgr2's other files (LNK-0002). Both declare `settings.toml` and `people.toml` alike and write the same text for them.
- ContractMgr2 is planned to allow the tasks in **a folder of their own** as well (two folders): people and roles of the tasks are then that folder's, and the person working is matched between the two by their reference.
- Both delete only the caches of their own worker since ContractMgr2's T1. Served from one address they still share what the browser keeps for that address, so give each its own.
- TABS refuses to delete a person in a folder that has ContractMgr2's records, because it does not read them.
- **Restricted folders** (M9) are not needed for the contracts. Without one attached, TABS works with a plain `Repo`, and the pages and services need only the members listed below. To give the tasks restricted folders in ContractMgr2 too, also bring `workspace.js`, the parts of `model.js` about several folders, the restricted entries of `ui/folders.js`, and attach, detach and follow from `main.js` ([Architecture](Architecture.md)).

## What ContractMgr2 has done

| | |
|---|---|
| T1 | the schemas `lists` and `task` and the folders in `toml-io.js`; the lists, tasks and relations in `model.js`; in `repo.js` the four rules the task services count on (a file no longer understood is never written over, a file of many records is never written over whole, nothing is saved to a name in other capitals, a form's save is compared with the text it was drawn from), `saveCalendar` and reading only some kinds; merge marks |
| T2 | the refresh each minute; what the task pages use of `ctx` (`seen`, `shown`, `fill`, `errors`, `now`, `done` with a button, actions on a change of a box); questions before typed text is lost; `toast.js` with a button |
| T3 | the rules, services and pages of tasks, with the tasks in the contracts folder (version 1.12.0); `canEdit` in `ui/who.js` |

What remains is for its later milestones.

## What to copy

| Copy | From | Notes |
|---|---|---|
| the rules of tasks | `app/js/domain/tasks/` | unchanged |
| the services | `services/tasks.js`, `lists.js`, `alerts.js`, and `services/common.js` as `services/task-common.js` | the other services require `./common.js`: the copy rewrites that to `./task-common.js` |
| the pages | `ui/pages/task-views.js`, `task-lists.js`, `task-form.js`, `board.js`, `calendar.js`, `lists.js`, `alerts.js`, `ui/drag.js` | unchanged |
| alerts | `alerts.js`, `alerts-device.js`, `idb.js`, the handlers at the end of `sw.js` | [Architecture](Architecture.md), "Alerts" |
| the styles | `app/css/tasks.css` | |
| the requirements and tests | `requirements/`, `tests/` | ids kept, except those of the next section |

The task files reach their helpers as `TABS.html`, `TABS.util` and so on. In ContractMgr2, a short script loaded before them sets `TABS.html = CM.html` and the like for `html`, `forms`, `router`, `table`, `detailPanel`, `util`, `days`, `names`, `tomlIo` and `model`, and a second one, loaded after them, registers `TABS.pages` in `CM.pages` and wraps `TABS.taskLinks.target` so that `contract`, `tender`, `supplier` and `scope` links open the record there (LNK-0006). `services.common` is **not** aliased: `existing`, `link`, `time` and `date` have the same names in both projects with other arguments and results, so TABS's file defines `TABS.services.common` itself.

## The ids of requirements

Both projects number the areas STO, UI, SEC and SYN. ContractMgr2 renames what clashes when it copies (its `tools/tabs/uids.json`). In the area STO, its numbers 0048 to 0050 stand for TABS's 0042, 0043 and 0045, its 0051 and 0052 for SYN-0001 and SYN-0002, and its 0053 to 0056 are reserved for TABS's 0048 to 0051. Since M9, TABS's STO-0052 to STO-0056 clash as well and need numbers from 0057 on there.

## The routes

`#/tasks…`, `#/upcoming`, `#/overdue`, `#/done`, `#/board`, `#/calendar`, `#/lists…` and `#/alerts` are free in ContractMgr2. TABS's `/` is ContractMgr2's Dashboard, so **Today** becomes `#/today`. ContractMgr2 keeps its own `/settings` and `/problems`; TABS's Settings and People pages are not brought over, and a link to a person goes to ContractMgr2's person page.

A link from a contract or tender to the tasks about it is `#/tasks?link=contract:12`, and a new one is `#/tasks/new?link=contract:12&title=…` (TSK-0015).

## What ContractMgr2's helpers lack

Nothing, since T3. The members of TABS's `services/common.js` that ContractMgr2's own file does not have come in `services/task-common.js`; `model.js` and `ui/who.js` give what the task pages ask of a model of several folders, with its one folder. `errors`, `html`, `names`, `router`, `table` and `detail-panel` have the same members as TABS's; their behaviour may still differ, so run the tests of the pages after copying.

## People

Once plugged in, ContractMgr2's own delete of a person is used; since T3 it also refuses a person whom tasks name (its INT-0006).

## The journals of the tasks (TABS 1.5.0, being brought into ContractMgr2)

Since 1.5.0 TABS keeps a journal for each task, in `tasks/journal/<id>.toml` ([Data Format](Data%20Format.md#tasksjournalidtoml)). ContractMgr2 1.16.1 and earlier do not know it: they list the folder `tasks/journal` once among their problems, go on reading and writing the tasks, and note nothing of what is changed there. Since 2026-12-31 its code has the format (the kind `journal`, `NOTED`, `domain/tasks/journal.js`) and knows the journals by name, but writes none yet; the steps are in its `PLAN-TABS.md`. What it needs in all: the kind `journal` and `NOTED` of `toml-io.js`, `domain/tasks/journal.js`, the journals of `repo.js`, `model.js` and `workspace.js`, and `services/journal.js` with the `note` that `services/tasks.js` gives each task it saves.

The page needs `ui/pages/journal.js` (with `linkHtml` and `notesHtml`, now in `task-views.js`), the route `/tasks/:id/journal/:entry`, the journal styles of `tasks.css`, the fourth argument (`guard`) of `detailPanel.wire`, the choices of `ui/errors.js` and `dialog.ask` for a task leaving a restricted folder, and from `main.js` the notice of lines that wait (`paintUnnoted`), the reading of the journal after a refresh and the forms marked `data-apart`. The requirements are TSK-0016 to TSK-0022. Until then a task moved or deleted there leaves its journal behind, which TABS lists among the problems.
