# Plan — TABS, a Tasks application on ContractMgr2's architecture

## Context

The project folder is empty (only the workspace file). It is to hold a complete Tasks application, **TABS**, that:

- has the **architecture of ContractMgr2**: a static page, no application server, no database, no build step; classic scripts under one namespace; records as TOML files in a folder the person chooses; `ui → services → repo → model / toml-io / storage`, `domain/*` pure;
- follows the **development lifecycle of Tertulias2's CLAUDE.md**: never work on `main`, requirements in StrictDoc with `@relation` traceability, technical, installation, user, training and presentation documents, tests of border conditions, a UAT suite, SAST and DAST;
- can be **installed as a PWA**, **syncs through a shared file system** as WABS and ContractMgr2 do, and **raises every alert a page without a server can raise**;
- can **later be plugged into ContractMgr2** without being rewritten.

Decisions taken with you while planning:

| # | Topic | Decision |
|---|---|---|
| D1 | Sync | As WABS and ContractMgr2: the page reads and writes the folder, refuses to overwrite a change made elsewhere, reads again on focus. **No git code in TABS.** The folder may be a git clone or sit in OneDrive or Dropbox; TABS documents it and reports what such tools leave behind |
| D2 | Closed-app alerts | **No push**, no sender of any kind. Only what the browser gives a page and its worker |
| D3 | First version | Lists, tags, priority, start and due date with time, reminders, recurrence, checklist, notes, search; Today, Upcoming, Overdue, Done; **and** people with assignees and roles, links to records, a board, a calendar |
| D4 | Language | English, texts in the code, no translation layer (ContractMgr2's D8), so the pages fit when plugged in |
| D5 | Namespace | `TABS` (ContractMgr2 uses `CM`); the service worker's cache is `tabs-<BUILD>` and it deletes only caches named `tabs-…` (ContractMgr2's worker deletes every other cache on its origin: the two must not share an address until plugged in) |

Found while exploring: no sibling project has Git sync or notifications, so alerts are new work; Tertulias2's own todos have no reminders, recurrence, tags or sub-items, so the task model is designed here.

`../ContractMgr2` and `../Tertulias2` are **read-only references**. Nothing is written there.

## Architecture

### Rule: copy before writing

ContractMgr2's generic files are copied and changed only in the namespace (`CM` → `TABS`), names and texts. Each copy and each deliberate change is recorded in `documentation/Architecture.md`.

| | Files (from `../ContractMgr2`) |
|---|---|
| Copy, namespace only | `app/js/storage.js`, `util.js`, `repo.js`, `theme.js`, `toast.js`, `row-link.js`, `return-to-core.js`, `sw-register.js`, `version.js`, `build.js`; `app/js/ui/html.js`, `router.js` (new route table), `table.js`, `forms.js`, `errors.js`, `dialog.js`, `who.js`, `folders.js`, `detail-panel.js`; `app/js/domain/days.js`, `formats.js`, `names.js` (the parts the lists need), `journal-links.js`; `app/js/services/common.js`, `settings.js`, the people and titles of `lookups.js`; `app/js/ui/pages/shell-pages.js`, `settings.js`, `people.js`; `app/css/app.css`, `shell.css`, `toast.css`; `serve.js`, `sw.js`, `tools/stamp.js`, `bump.js`, `gen-example.js`, `tools/zap/baseline.yaml`; `uat/uat-checklist.html`; `vendor/smol-toml/`; `strictdoc_config.py`; `.github/workflows/pages.yml`; `LICENSE` and the documentation licence; and the tests of each (`storage`, `util`, `repo`, `toml-io`, `ui-*`, `serve`, `pwa`, `shell`, `docs`, `uat`, `theme`, `toast`) |
| Copy and adapt | `app/js/toml-io.js` (reader and canonical writer kept; `SCHEMAS` replaced; two field types added: `time` `HH:MM` and `strs`, a list of short texts), `app/js/main.js` (the shell: menubar, alerts, a refresh timer), `index.html`, `manifest.webmanifest`, `scope-dnd.js` → the pattern of the board's and the calendar's drag and drop |
| New | `model.js`, everything under `domain/tasks/`, `services/tasks.js`, `services/lists.js`, `services/alerts.js`, the task pages, `alerts.js` (DOM), the worker's alert handlers, `app/css/tasks.css`, icons, example data |

### Data folder

```
<data folder>/
  settings.toml            organisation, time_zone, [roles]       ContractMgr2's file, same schema (its [counters] kept as read)
  people.toml              titles, people                         ContractMgr2's file, same schema
  tasks/
    tasks.toml             the lists (id, name, colour, position, archived) and the folder's alert defaults
    items/<id>.toml        one task per file
    calendar.ics           written only when asked (D2)
```

- Everything TABS adds is under `tasks/`: ContractMgr2 does not read unknown sub-folders, and reports an unknown `.toml` at the top. So a standalone TABS can already open a ContractMgr2 data folder, with its people and roles, and ContractMgr2 ignores the tasks until plugged in. TABS reads only these paths and ignores ContractMgr2's other files.
- A task: `title` (required, 300), `notes` (plain text with `[[kind:key|label]]` links, never HTML: no sanitiser is needed), `list`, `tags`, `priority` (`none low medium high urgent`), `status` (`todo doing waiting done`), `start`, `due`, `due_time`, `assignee`, `position`, `links` (`kind:id`), `created_at`, `created_by`, `done_at`, `done_by`, `archived` (no `updated_at`: Gate A); `repeat` (every *n* days, weeks, months or years, weekdays, the day of the month, counted from the due date or from completion, until a day); and the arrays `checklist` (id, text, done), `reminders` (id, minutes before the due moment, or an instant), `completions` (at, by, due).
- **Every action writes one file.** Completing a repeating task rolls it forward in place (new due date, checklist cleared, a line in `completions`) instead of creating a second file. Reordering on the board changes one task's `position`.
- `schema = 1`; ids as ContractMgr2 (`util.newId`); days as `YYYY-MM-DD`, moments in the organisation's time zone; the canonical writer gives stable diffs.

### Layers and new modules

```
ui/pages/tasks.js      list, detail, form, quick add, Today, Upcoming, Overdue, Done   (side panel: detail-panel.js)
ui/pages/board.js      columns by status; drag, and a "Move to" control for the keyboard
ui/pages/calendar.js   month and week; drag to another day
ui/pages/lists.js      lists and tags          ui/pages/alerts.js   the alerts centre and this device's choices
alerts.js (DOM)        permission, timers, system notifications, badge, title, snapshot for the worker
services/tasks.js      save, complete, reopen, move, reorder, snooze-free deletes; lists.js; alerts.js (reads only)
domain/tasks/          status.js (open, overdue, due today), recurrence.js, alerts-plan.js, quick-add.js,
                       filters.js (search, sort, group), board.js, calendar.js, ics.js, links.js      all pure
model.js               indexes, back-references, rules across records, as ContractMgr2's shape (person, settings, problems, blocked, timeZone) plus task and list
```

Routes (hash, as ContractMgr2): `#/` Today, `#/upcoming`, `#/overdue`, `#/tasks` (filters, sort, search and page in the address), `#/tasks/new`, `#/tasks/:id`, `#/tasks/:id/edit`, `#/board`, `#/calendar`, `#/done`, `#/lists…`, `#/people…`, `#/alerts`, `#/settings`, `#/problems`.

### Alerts (D2): what is built, by where the app is

| State of the app | What TABS does |
|---|---|
| Open and visible | a bell with a count in the menubar, the alerts centre, a toast when a reminder comes due, `(n)` in the tab title |
| Open in the background, or installed and running | a system notification through the worker (`registration.showNotification`, one `tag` per task and moment, **Open** and **Snooze**), and the icon badge (`navigator.setAppBadge`: overdue plus due today) |
| Closed, installed in Chrome or Edge | Periodic Background Sync: the worker reads a snapshot of the coming alerts that the page keeps in IndexedDB (titles and moments, never the folder) and shows what came due. The browser decides how often (hours, not minutes); the manual says so |
| Closed, anywhere | a calendar file with alarms (`.ics`, events or todos, repetition as `RRULE`) to import or subscribe to: downloaded, or kept as `tasks/calendar.ics` when asked |
| Opened by double click (`file://`) | in-page alerts only: there is no worker |

`domain/tasks/alerts-plan.js` is the one place that decides which alerts exist: from the model, "now", the person of *Who am I?* (my tasks and unassigned ones) and this device's choices, it returns the alert moments. What was already shown and what was snoozed are kept per device (IndexedDB), never in the folder. The page plans a timer to the next moment and again on every change, on focus and each minute. The Content-Security-Policy is ContractMgr2's, unchanged (`connect-src 'self'`).

### Shared folder and git (D1)

- ContractMgr2's mechanism unchanged: conflict check on save (reload or overwrite), refresh on focus; added, a refresh each minute while the page is visible and idle, so alerts follow changes made elsewhere.
- Reported in *Problems*, with what to do: a sync client's "conflicted copy" of a file (as ContractMgr2), and a file with git's merge markers (`<<<<<<<`), which is blocked and never written.
- `documentation/Shared Folder and Git.md`: a shared drive, a sync client, a git clone (what to commit, a suggested `.gitattributes`, what a pull looks like to the page, how to resolve a merge by hand). No script runs git.

### The seam for ContractMgr2

Kept by rule and by tests, and written in `documentation/Plugging into ContractMgr2.md`:

1. A page is ContractMgr2's object (`title`, `render`, `actions`, `forms`, `mount`) and receives its `ctx`; a service is `(repo, actor, values)`; storage has its interface.
2. Task code reaches helpers only through the namespace object, so in ContractMgr2 a short script aliases `TABS.html = CM.html`… and registers `TABS.pages` in `CM.pages`; the feature files are copied unchanged.
3. `settings.toml` and `people.toml` are declared exactly as ContractMgr2 declares them; the task schemas and the task rules of `model.js` are separate blocks that move into ContractMgr2's `toml-io.js` and `model.js`.
4. `tests/contractmgr2-compat.test.js` runs when `../ContractMgr2` is present (skipped otherwise): the two shared schemas are equal, ContractMgr2's `toml-io.roleOf` ignores `tasks/…`, and TABS opens `../ContractMgr2/example` with no problem.

## Lifecycle (written into `CLAUDE.md` in M0)

`CLAUDE.md` merges ContractMgr2's architecture rules and commands with Tertulias2's rules:

- **Git:** `git init`; the initial commit is the only one on `main`. One branch per change (`feat/ fix/ docs/ refactor/ chore/`), all tests green before each commit, `git merge --no-ff` when verified. No remote is created and nothing is pushed unless asked.
- **With every change:** requirements in `requirements/*.sdoc` (UID `<AREA>-<NNNN>`, never reused; areas `STO TSK LST REC ALR BRD CAL PPL LNK SYN PWA UI SEC`), `// @relation(UID, scope=…)` in code and tests, tests of all border conditions (a bug fix starts with a failing test), the affected documents, and `uat/uat-web-data.js` (ids stable, append-only).
- **Documents** in `documentation/`, indexed in its `README.md`: Architecture, Data Format, Installation, User Manual, Training, Presentation, Tasks, Alerts, Shared Folder and Git, Plugging into ContractMgr2; `tests/docs.test.js` checks UIDs, links and the index.
- **SAST and DAST whenever plan mode is used** (so in this work), reported as Tertulias2 does in `documentation/security/sast-report-<date>-<topic>.md` and `dast-report-…`: tools, scope, what was checked by UID, what stays open, and plainly what was not run.
  - SAST: `tests/sast.test.js` (no `innerHTML`, `insertAdjacentHTML`, `eval`, `new Function`, `document.write` or inline handler outside `ui/html.js`; the exact CSP), `node --check` of every script, and a security review by a separate agent given the changed files without conclusions (semgrep is not installed here; the report says so).
  - DAST: OWASP ZAP baseline (`/Applications/ZAP.app` is installed) against `NO_OPEN=1 node serve.js <free port>` with the copied plan, plus `tests/serve.test.js` (methods, Host header, traversal).
- **Commands:** `npm start` (port **8438**, so its folders and worker never share ContractMgr2's address), `npm test`, `npm run stamp`, `npm run bump`, `npm run gen-example`, `npm run smoke`, `strictdoc export . --output-dir <outside>`.

## Milestones

Each is one branch, merged when its tests are green; requirements, code, tests, documents and UAT move together.

| | Content | Done when |
|---|---|---|
| **M0** Skeleton | `git init`, `CLAUDE.md`, `PLAN.md` (this plan), `package.json`, the copied kernel and its tests, `index.html` with the CSP, `sw.js` and manifest (`id`, shortcuts *New task* and *Today*), icons from `tools/gen-icons.js` (Node's zlib, no dependency), document and requirement skeletons | `npm test` green; `npm start` shows the start page; installable |
| **M1** Format, model, repository | `SCHEMAS`, the two field types, `model.js`, `example/` (every field and relation), `Data Format.md` kept equal to the schemas by a test | round trip of every file; hostile and broken files reported, never written |
| **M2** Domain | recurrence, status, alert plan, quick add (`Call the supplier !high #legal @abs ^work due:2027-01-05 14:00`), filters and sorts, board, calendar grid, `.ics`, links | border tests: month ends, leap days, change of clock in the time zone, zero, one, many, maximum and over, duplicates by case and space |
| **M3** Services | tasks, lists, people, titles, settings, roles; each role; a failed write; a change made elsewhere | every refusal has a test |
| **M4** Shell and task pages | start page, menubar with counts, *Who am I?*, Today, Upcoming, Overdue, Done, the list with filters and side panel, detail, form, quick add, lists, tags, people, settings, problems | drawn in Node for no, one and many records, each role, read only, refused form, hostile values |
| **M5** Board and calendar | drag and keyboard moves; month and week | the same, plus `npm run smoke` |
| **M6** Alerts and PWA | `alerts.js`, the alerts centre, notifications, badge, timers, snapshot, the worker's `notificationclick` and `periodicsync`, `.ics` export | worker and planner tested in a VM as `pwa.test.js` does; in Chrome, a reminder set two minutes ahead is shown with the page hidden |
| **M7** Shared folder and seam | the minute refresh, merge markers and conflicted copies in *Problems*, the two documents, the compatibility test | TABS opens ContractMgr2's example folder; ContractMgr2 opens a folder with `tasks/` with no problem |
| **M8** Hardening and release | SAST and DAST with their reports, fixes, User Manual, Training (modules with exercises on the example), Presentation, Installation, the full UAT suite, version 1.0.0 | every requirement has code and a test in StrictDoc's traceability; reports written; UAT ids checked by `tests/uat.test.js` |
| **M9** Restricted folders | lists in folders that only some people can open, in one joint view: [M9](#m9-restricted-folders-lists-that-only-some-people-can-open), in seven rows and Gate C | version 1.2.0; nothing restricted is ever written in the base folder |
| **M10** The owner's decisions | what the audits of M8 and M9 left to decide: [M10](#m10-the-owners-decisions-on-the-open-findings-of-the-two-audits), in three rows | version 1.4.0; no finding of either audit is left "to decide" |

## Models and effort

As ContractMgr2's `plan_models.md`, with today's models. Copied into `plan_models.md` in M0; `CLAUDE.md` gains WABS's rule that every plan ends with this table.

| Milestone | Model | Effort |
|---|---|---|
| M0 Skeleton: the copied kernel and its tests | Sonnet 5.6 | medium |
| M1 Format, model, repository | Opus 5.6 | high |
| Gate A: review of the data format, before anything is built on it | Fable 5.2 | high |
| M2 Domain: recurrence, time zones, the alert plan, `.ics` | Opus 5.6 | high |
| M2 Domain: quick add, filters and sorts, board order, calendar grid | Sonnet 5.6 | medium |
| M3 Services | Opus 5.6 | high |
| Gate B: review of the write side | Fable 5.2 | high |
| M4 Shell | Opus 5.6 | medium |
| M4 Task, list, people and settings pages | Sonnet 5.6 | medium |
| M5 Board and calendar | Opus 5.6 | medium |
| M6 Alerts and PWA: planner wiring, timers, the worker | Opus 5.6 | high |
| M7 Shared folder and the seam for ContractMgr2 | Sonnet 5.6 | medium |
| M8 Security review and audit (SAST, DAST, traceability) | Fable 5.2 | high |
| M8 Fixes from the audit | Opus 5.6 | medium |
| M8 User Manual, Training, Presentation, Installation, UAT | Sonnet 5.6 | medium |

- Opus 5.6 is the default. It is at high effort where a mistake would be silent or hard to undo: the file format, dates across time zones and repetition, writes without transactions, and alerts (a reminder that never fires shows no error).
- Sonnet 5.6 takes the work whose criteria are objective: copies checked by the original's tests, and pages that follow the pattern of "How a page is built".
- Fable 5.2 is only for the two review gates and the final audit, where finding the problem is the hard part.
- Escalation: a milestone that fails its criteria twice is repeated one model up before effort is raised. xhigh is for diagnosing a failure; max is not used.
- Haiku 5.5 leads no milestone; it suits sub-agents that search ContractMgr2 for the file to copy.
- Parallel work in separate worktrees: the two halves of M2; the pages of M4 with M5 once the shell is merged.

## How it is executed: one milestone at a time

- Auto mode applies **inside one milestone only**. At its end I stop: I report what was done and verified, name the next milestone with its model and effort, and wait. Nothing of the next one is started until you say so.
- **Approving this plan starts nothing.** Switch first (`/model`, `/effort`: Sonnet 5.6, medium for M0), then say "start M0".
- Where a milestone has two rows in the table (M2, M4, M8), and at Gates A and B, I also stop between them, so you can switch.
- A new session finds its place in `PLAN.md`: each milestone records there its state, its branch and what is left open. `CLAUDE.md` carries these rules.

## State

| Milestone | State | Branch | Left open |
|---|---|---|---|
| M0 | done | `feat/m0-skeleton` | UAT WEB-STO-001 to WEB-UI-003 to be walked by hand |
| M1 | done | `feat/m1-format` | UAT WEB-STO-004 to WEB-STO-007 to be walked by hand. For M4: the dates of the example are fixed (January 2027), so the demonstration must move them to today; `tests/ui-who.test.js` still uses a model of its own. STO-0039 has only its repository half (`refresh({hold})`) until the services of M3 |
| Gate A | done, waiting for M2 (first row) | `fix/gate-a-format` | UAT WEB-STO-008 to be walked by hand. What it leaves to M2, M3, Gate B and M7 is in `documentation/Gate A Review.md`, "For later milestones" |
| M2, first row (dates, alert plan, calendar file) | done | `feat/m2-dates-alerts` | No page yet, so no UAT. For M3: refuse to complete a task already done; undoing a completion. For M6: say how many dates were passed over; `ics.same` before writing `tasks/calendar.ics` |
| M2, second row (quick add, filters, board, calendar, links) | done | `feat/m2-lists-views` | No page yet, so no UAT. For M3: services use `board.move`/`place` for positions and `recurrence.complete` when `completes`; `quickAdd.parse` gives no ids for new lists. For M4: show `quick-add`'s `unknown`; build note links from `links.parse`/`target`. For M5: repeating tasks show only their current date in the calendar |
| M3 | done | `feat/m3-services` | No page yet, so no UAT. For Gate B: "overwrite" over a file this version can't read, and over `People.toml` with other capitals (`documentation/Gate A Review.md`). For M4: show `quick_add`'s `unknown`, `next.skipped`, an undo toast with `undo`, and the `blockers` of a refused delete; completing from the form (`save_task`) returns neither `next` nor `undo` |
| Gate B | done | `fix/gate-b-write-side` | What it leaves to M4, M5 and M7 is in `documentation/Gate B Review.md`, "For later milestones": every form keeps `repo.seen(...)` and gives it back with its save; offer "Overwrite" only when the conflict says so; draw again after `blocked` with `changed`; no refresh while a form has unsaved changes; lists for tags, links, checklist and reminders. ContractMgr2 had the counter defect itself: corrected in its version 1.11.1 |
| M4, first row (the shell) | done | `feat/m4-shell` | UAT WEB-STO-009, WEB-STO-010 and WEB-UI-004 to WEB-UI-006 to be walked by hand. For the pages: `documentation/Architecture.md`, "How a page is built"; copy ContractMgr2's `ui/table.js`; replace the Today and Settings of `ui/pages/shell-pages.js`, keeping "Close this folder"; Today lists what the menubar counts (`taskStatus.counts`); show `next.skipped`, `unknown` and Undo (`ctx.done` with a button). For M7: the refresh each minute calls the shell's `refreshNow`, which already stands aside for a form |
| M4, second row (the pages) | done | `feat/m4-pages` | UAT WEB-TSK-001 to WEB-TSK-007 and WEB-LST-001 to WEB-LST-003 to be walked by hand. For M5: the pages of board and calendar follow `task-lists.js`; `task-views.js` writes a task's row, dates and tick. A toast can cover "Open as" for some seconds |
| M5 | done | `feat/m5-board-calendar` | UAT WEB-BRD-001 to WEB-BRD-004 and WEB-CAL-001 to WEB-CAL-003 to be walked by hand; dragging was tried in Chrome only. `npm run smoke` is new. For M6: alerts open a task by its address; toasts cover "Open as" for some seconds. For M7: the refresh each minute must also stand aside while a task is being dragged (`.dragging`), as drawing the view again ends the drag |
| M6 | done | `feat/m6-alerts` | UAT WEB-ALR-001 to WEB-ALR-008 to be walked by hand: a real click on a notification, the number on the icon and the check with the application closed can't be tried in headless Chrome. For M7: `alerts.js` already has a clock of each minute (`env.minute` in `main.js`): the refresh of the folder can go there; the files of the alerts for the seam are listed in `documentation/Architecture.md`, "Alerts". For M8: the calendar kept in the folder is written only when asked, so it can be old |
| M7 | done | `feat/m7-shared-folder` | Version 0.3.0. UAT WEB-SYN-001 to WEB-SYN-004 to be walked by hand: a real shared or synchronised folder and a disconnected drive were not tried. For M8: the project has no remote; `documentation/Plugging into ContractMgr2.md` lists what ContractMgr2 lacks, and the marks check needs its writer there |
| M8, first row (security review and audit) | done | `docs/m8-audit` | Nothing in the application was changed. `documentation/M8 Audit.md` lists 45 findings (3 high, 12 medium, 21 low, 9 notes), each with how to see it: the fix row takes them in that order, each fix starting with a failing test. The criterion "every requirement has code and a test in StrictDoc's traceability" is not met yet (finding 13). To decide before or during the fixes ("To decide" in that document): where TABS is published (finding 4: it shares its address with ContractMgr and WABS), reminders from a hidden page (11), a task added inside the lead time (12), deleting a task changed elsewhere (5), the workspace file, the company named in the example and the copyright holder (34, 35). The project has a remote now (`origin`, public) and is published by `.github/workflows/pages.yml` |
| M8, second row (fixes from the audit) | done, waiting for M8 (manuals and release) | `fix/m8-audit` | [What was done](documentation/M8%20Audit.md) for each finding. Fixed: 35 of the 45. In part or not: 4, 11, 12, 24, 34, 35, 36, 39, 44, 45. **To decide by the owner:** where TABS is published (4); whether a hidden page reads the folder before reminding (11); whether a task added inside the lead time reminds (12); the workspace file and the path in this plan, the company named in the example (34); the copyright holder and publishing the licence (35) |
| M8, third row (manuals, training, presentation, installation, UAT, version 1.0.0) | done | `docs/m8-release` | User Manual, Installation, Presentation rewritten; Training modules 6 and 7; 20 new acceptance cases (repetition, people, links, installation, security: finding 36). Left open: the owner's decisions of the second row (4, 11, 12, 34, 35); nothing links to the Overdue page; the acceptance tests are still to be walked by hand |
| M9, plan | done | `docs/m9-plan` | Nothing in the application was changed. That one answer to the browser reopens every folder is documented by Chrome but was not tried: the first acceptance test of row 3. ContractMgr2 is bringing in the tasks at the same time (its branches `feat/tasks-format` and `feat/tasks-shell`), so in rows 1 and 2 the services must keep working with a plain `Repo` and one folder. Both were merged there the same day, and the list of what it lacks was corrected (`fix/compat-t2`) |
| M9, row 1 (workspace and model) | done | `feat/m9-workspace` | No page uses it yet, so no UAT. **For row 2:** `services/lists.js` writes every list of the model and `services/alerts.js` every task, so with a restricted folder the workspace refuses both until they say the folder (`change.folder`, the third argument of `saveCalendar`) and use `m.listsOf`; paths come from `model.pathOf`; `remove_copy` has `m.twins`. While a restricted folder is unavailable, the copy a stopped move left in the base is shown and can be changed (decided in row 2: it stays so). **For row 3:** `main.js` calls `repo.seen` on an object with only `files`, which the workspace does not support; try by hand which error Chrome gives for a share that is read only (`NotAllowedError` is taken for it). The gate against leaks (`guard` in `workspace.js`) was added to the plan |
| M9, row 2 (services) | done | `feat/m9-services` | No page uses it yet, so no UAT. **For Gate C:** the positions of base tasks may have gaps that hint at tasks not seen; what a person types in a base task is not looked at. **For row 3:** `main.js` forces a save through an object made from the repository, and `workspace.move` must be called on the workspace itself (a conflict of a move never offers to overwrite, so it need not be forced); `ui/errors.js` must take `Moving` as a question; try by hand which error a read-only share gives. **For row 5:** the form asks on `Moving` and saves again with `fields.move`; quick add says `folder`; Problems offers "Remove the other copy" (`remove_copy`) |
| M9, Gate C (review of rows 1 and 2) | done | `fix/gate-c-folders` | [Gate C Review](documentation/Gate%20C%20Review.md): 15 defects fixed, each from a failing test, two of them a task lost and one a restricted task written in the base from row 3 on. **For row 3:** refuse to attach the base or a folder already attached (`isSameEntry`); `Moving` is a question; controls follow the state of the record's folder. **For row 4:** save the calendar of a folder again after a task moves out of it. **For row 5 (decided by the owner):** a copy that differs is removed from the application after it shows the fields that differ and asks; `remove_copy` still refuses it, and needs that agreement as an argument. **For row 7:** the limits of the review |
| M9, row 3 (shell) | done | `feat/m9-shell` | UAT WEB-STO-011 to WEB-STO-018 to be walked by hand; **the browser's permission question (WEB-STO-012) and a share that is read only (WEB-STO-015) can't be tried in headless Chrome.** Settings already lists, attaches and detaches the folders, and the task form asks before a move. **For row 4:** the alerts follow a folder attached or detached (`ALERTS.use`), but what was dismissed or put off for a folder that is unavailable is still forgotten; the snapshot has to be checked. **For row 5:** the pages show no folder yet: lists of the same name look the same in the form, quick add does not say where a task went, and controls do not use `ctx.canEdit` |
| M9, row 4 (alerts and worker) | done | `feat/m9-alerts` | UAT WEB-ALR-010 to WEB-ALR-014 to be walked by hand: no real notification was tried with a restricted folder, nor the worker with the application closed. A task that leaves a folder is taken out of the calendar file kept there by itself, instead of offering to save it again; a folder reminds from when it was attached; while one is unavailable the worker keeps its last reminders. **For row 5:** `CalendarLeft` is a message that says what to do, and the page reads the folder again; the page of alerts already has the choice of folder for its calendar, but its tables do not say which folder a task is of |
| M9, row 5 (pages) | done | `feat/m9-pages` | UAT WEB-STO-019 to WEB-STO-022 to be walked by hand. Found and fixed a defect of row 3: with a restricted folder attached, ticking or dragging a task failed. A copy that differs is now removed from **Problems** after the values are shown. **For row 6:** no separate reviewer has looked at rows 3 to 5; the values of a copy are cut at 300 characters. **For row 7:** the manual says the marks, the filter and the two copies; Installation, Training and Presentation do not yet |
| M9, row 6, first part (audit) | done | `docs/m9-audit` | [M9 Audit](documentation/M9%20Audit.md): 33 findings (1 high, 2 medium, 18 low, 12 notes); **nothing in the application was changed**. The row's criterion, "no high or medium finding open", is not met until findings 1 to 3 are fixed. Five questions are the owner's to decide (how a tab learns of an attach or detach, long values in Problems, a share that does not answer, the errors of a read-only share, two copies in two restricted folders). To try by hand before the release: the error Chrome gives on a share that is read only (note 22) |
| M9, row 6, second part (fixes from the audit) | done | `fix/m9-audit` | [What was done](documentation/M9%20Audit.md), by number: no high or medium finding is open; of the low ones, 19 (a share that does not answer) is the owner's to decide and 18 is fixed in part. New: STO-0056, a tab follows what another attached or detached. UAT WEB-STO-023 and WEB-STO-024 to be walked by hand, with those of rows 3 to 5; the error of a real read-only share (note 22) is still to be tried. **For row 7:** the manual and Alerts say what changed here; Installation, Training and Presentation say nothing yet of restricted folders |
| M9, row 7 (documents, UAT, release 1.2.0) | done | `docs/m9-release` | Version 1.2.0. The documents say restricted folders; Training module 8; UAT WEB-SYN-006 and WEB-SYN-007. Left open: the acceptance tests of M9 are still to be walked by hand, first WEB-STO-012 and WEB-STO-015 (the permission question, a share that is read only) and WEB-SYN-006 (real shares); finding 19 of the audit is the owner's to decide. Pushed and published on 2026-12-28 |
| TB (ContractMgr2's plan, "Tasks") | done | `feat/contractmgr2-links` | A stored link to a contract, tender, supplier or scope is what `taskLinks.target` says (LNK-0006); `#/tasks/new` takes `title` and `link` (TSK-0015); the plugging guide is up to date. No version bump: not published. WEB-LNK-003 to be walked by hand. |
| M10, plan | done | `docs/m10-plan` | Nothing in the application was changed. The owner decided on 2026-12-28: TABS stays published where it is (M8 4); a hidden page reads the folder each minute (M8 11); a task added inside the lead time reminds at its due moment (M8 12); a restricted folder has 30 seconds to answer (M9 19); the workspace file leaves the repository and the example names an invented company (M8 34); the copyright holder is ABS, and the licence is published and shown in Settings (M8 35). The owner's uncommitted change in `TABS.code-workspace` is left alone |
| M10, row 1 (alerts: findings 12 and 11) | done | `fix/remind-inside-lead-time`, `feat/hidden-page-reads` | UAT WEB-ALR-016 and WEB-ALR-017 to be walked by hand. After the update, a task still open that was added inside its lead time and is already past its due moment reminds once. One difference from the plan: a hidden page left with the keyboard in a box is read, and only its drawing waits; with a form not saved or a question open it is not read. The calendar file keeps the reminders as written, so there such a task does not remind at its due moment. After the computer slept, the first reminders can be of tasks completed meanwhile, until the folder is read. **For row 3:** findings 11 and 12 in `documentation/M8 Audit.md` |
| M10, row 2 (a restricted folder that does not answer: finding 19) | done | `feat/folder-time-limit` | UAT WEB-STO-025 to be walked by hand: no real share was made to hang. Three things the plan did not have: a restricted folder is always read into a copy, or a late answer would change the text a page was drawn from; after one failure to answer it is asked in the background, so the page does not wait 30 seconds every minute; what came late is read once more before the folder is available. Several folders are waited for together (`attachAll`), and opening says after three seconds that it waits. While it waits, an action waits too. A save or a move that hangs has no limit. **For the owner:** a journal for each task was asked for on 2026-12-28 and is not planned yet |
| M10, row 3 (public repository, licence, documents, release 1.4.0: findings 34, 35 and 4) | done | `chore/public-repository`, `feat/licence-notice`, `docs/m10-release`, `chore/bump-1.4.0` | Version 1.4.0, pushed and published on 2026-12-28. **For the owner:** every push also runs GitHub's own publication of the branch ("pages build and deployment"), so *Settings › Pages › Source* is not "GitHub Actions" as `documentation/Installation.md` says: change it there. No finding of either audit is left to decide; finding 4 needed no change in ContractMgr, whose published worker already deletes only its own caches. UAT WEB-UI-010 to be walked by hand, with WEB-ALR-016, WEB-ALR-017 and WEB-STO-025. `LICENSE.txt` answers on the published site. |
| M11, plan | done | `docs/m11-plan` | Nothing in the application was changed. The owner decided on 2026-12-28: every change is noted by itself and people write entries too; the journal is a file of its own, `tasks/journal/<id>.toml`; its author and administrators correct a written entry; leaving a restricted folder the person is asked whether the journal goes along; of the notes only that they changed. **No push between row 1 and the end of row 4**: journals would be written that no page shows |
| M11, row 1 (format, comparison, repository) | done | `feat/journal-format` | No page and no service uses it yet, so no UAT. The journals of the two examples came now and not in row 4: a test asks the example for a value of every field. **For row 2:** deleting a task leaves its journal, which is then a warning, until `delete_task` removes it; `changeJournal` does not look at whose journal it is, and a journal that is not understood can't be removed through it; the workspace drops `note` (`_save`) and has no `journal` yet. **For row 3:** `repo.unnoted` holds what could not be written, for the page to say |
| M11, row 2 (services and folders) | done | `feat/journal-services` | No page shows a journal yet; the manual and the UAT come with row 4, as planned. Different from the plan: the question with three answers came now and not in row 3, or no task with a journal could leave a restricted folder in between; a copy in a restricted folder is asked about too; a note is given the task as written besides the one before; lines tried again are added only if they are not there (found by a test: a write that fails after it was done wrote them twice, since row 1). Decided by the owner on 2026-12-29 and done on `feat/journal-edited-by`: a corrected entry says who corrected it last (`edited_by`, `edited_by_name`), besides when. **For Gate D:** lines that wait are lost when the page closes or the folder is detached, and no page says so before row 3 |
| M11, Gate D (review of rows 1 and 2) | done | `feat/journal-edited-by`, `fix/gate-d-journal` | [Gate D Review](documentation/Gate%20D%20Review.md): six decisions, ten defects fixed, each from a failing test (`tests/gate-d.test.js`); eight of them found by the separate reviewer. Before it, by the owner's decision, a corrected entry says who corrected it. Kept and said there: three equal changes within one second may lose a line; lines that wait are in memory. **For row 3:** `ws.journal` is refused for a folder that can't be read; `repo.unnoted` may hold a reason without lines; show who corrected an entry. After it, by the owner's decision (`fix/who-while-people-unread`): `created_by` and `done_by` too name who the page said acts while `people.toml` can't be read |
| M11, row 3 (the page) | done | `feat/journal-page` | The manual and the UAT come with row 4, as planned. Different from the plan: lines that wait are said in a notice above every page while they wait, not in a message that the next action removes; a draft of an entry does not stop the page from being drawn again or the folder from being read; the side panel asks before a draft in it is lost; a correction refused because the entry changed keeps what was typed and shows what the entry now says. Found by it and fixed: the reason why a change could not be told was gone with the next reading, and not with the next save (TSK-0018). The question with three answers existed since row 2, and was tried in Chrome now. **For row 4:** the manual must say that a journal is no proof, what is not noted and that lines that wait are lost when the page closes; UAT with a journal held by another program and with two computers |
| M11, row 4 (documents, example, UAT, release 1.5.0) | done | `docs/m11-release`, `chore/bump-1.5.0` | The journals of the examples came with row 1, so nothing was generated here. UAT: WEB-STO-026, 027, WEB-TSK-008 to 011, WEB-SYN-008 to 010 and WEB-SEC-005 were written and not walked; WEB-STO-016 was amended, as the move back now asks about the journal. **M11 is done and nothing is pushed**: the push publishes 1.5.0, when the owner asks |

## Verification

1. `npm test` (Node's runner, no dependency) after every change; `tests/pwa.test.js` fails on a stale fingerprint, `tests/shell.test.js` on a script missing from `index.html` or `sw.js`, `tests/docs.test.js` on an unknown UID or a broken link.
2. `npm run smoke` (new, from the Chrome-driving code of `../ContractMgr2/tools/visual/run.js`): headless Chrome opens `?demo`, visits every route in light and dark, creates, completes and moves a task, and fails on a console error or a CSP refusal.
3. By hand in Chrome against `npm start`: choose an empty folder, add tasks, edit a task's file in a text editor and see the conflict question; install the app; allow notifications and see a reminder with the window hidden; import the `.ics` into Calendar.
4. `strictdoc export . --output-dir <outside the project>`: no requirement without a relation.
5. ZAP baseline and the separate security review, written into the two reports.
6. With `../ContractMgr2` present: the compatibility test, and ContractMgr2's own `npm test` still green there, untouched.

## Limits, said plainly in the manual

- Editing needs a browser that can write a folder (Chrome or Edge on a computer); others open it read only, as ContractMgr2.
- With the app closed there is no alert on an iPhone, and on Chrome or Edge only when the browser grants a periodic check; the calendar file is the dependable way.
- Roles decide what the pages show; they do not protect the files.

## M9: restricted folders (lists that only some people can open)

### Context

Today one data folder holds every list, and whoever can open the folder reads all of it: roles only decide what the pages show. The owner wants lists whose information only some people can reach. Without a server, only the permissions of the shared folder can enforce that, so such lists must live in another folder.

Decided with the owner:

| Topic | Decision |
|---|---|
| Access | Hierarchical: everybody has the base folder, some people also have one or more restricted folders |
| Carriers | Network drive or SharePoint, Dropbox, personal OneDrive. So a restricted folder is a separate share, chosen separately |
| View | One joint view: Today, lists, board, calendar, search, alerts |
| ContractMgr2 | Does not need this for contracts |
| Links | A task links to tasks of its own folder or of the base; never from the base to a restricted folder, nor between two restricted ones |
| Moving between folders | Any editor who can write both the source and the destination |
| A move that stopped half-way, with the restricted folder unavailable | The copy left in the base is shown and can be changed as any task |

Outcome: TABS opens the base plus the restricted folders attached on this device. Someone without a restricted folder finds no trace of it in the base. With none attached, everything works exactly as in 1.1.1. Released as **1.2.0**.

### Design

**A restricted folder** holds only `tasks/tasks.toml` and `tasks/items/`, in the present format: **no new file and no change of schema**. People, roles, organisation, time zone and reminder defaults come from the base. Its label is the folder's own name.

**One repository per folder, joined above.** This replaces the storage adapter suggested in the conversation: `repo.js` already treats one folder's absence (`gone`), conflicts, blocked files and read-only state as a whole. One joint storage would let the loss of a restricted folder close the base.

```
pages → services → workspace.js (new; same interface as Repo) → repo.js, one per folder, unchanged → storage.js
```

| File | Change |
|---|---|
| `app/js/workspace.js` (new) | Same members the services and pages use of `Repo`: `model, load, refresh, save, seen, saveCalendar, newId, instant, readOnly, storage`. Builds the joint model from the files of all repositories, sends each change to the folder of its record, and keeps a state per folder: `open`, `read-only`, `unavailable` with the reason. Used only when a restricted folder is attached; otherwise `shell.repo` stays a plain `Repo` |
| `app/js/model.js` | `build` accepts the folder of each file. New side maps `folderOf.task` and `folderOf.list`, and `pathOf(kind, id)`. The folder is **not** a field of the record, because the writer refuses unknown properties. Problems name the folder. New warnings: a list of another folder, a link the rule above forbids |
| `app/js/services/common.js`, `tasks.js`, `lists.js`, `people.js`, `alerts.js` | Take paths from the model instead of `IO.pathOf`; the rules below; new `move_to_folder` and `remove_copy` |
| `app/js/ui/folders.js` | The remembered entry of the base also keeps `restricted: [{key, name, handle}]`; `remember` and `reopen` must not drop it. In IndexedDB only, never in the base |
| `app/js/main.js` | Attach, detach, reopen; states in the banner; `ctx.canEdit(record)` beside `ctx.can.edit` |
| `app/js/alerts.js`, `alerts-device.js` | Joint alerts under the key of the base |
| Pages: `task-form`, `task-views`, `task-lists`, `lists`, `board`, `calendar`, `alerts`, `settings`, `shell-pages` | Folder label, choice of folder, states |

### Rules

**Nothing restricted reaches the base**
1. A new task goes to the folder of its list. The form groups lists by folder, with a "No list" for each, and says "Kept in: …" before saving.
2. Quick add writes **nothing** when `^list` is unknown or names lists in two folders while a restricted folder is attached, even unavailable: today it would save the title in the base, for everybody to read. Its message names the folder used.
3. The base's `calendar.ics` has only the base's tasks; each restricted folder can have its own. The download has everything, and says so.
4. Links are refused by the services as decided above. List names must be unique only within their folder. The spelling of a tag is taken from the task's own folder or the base.

**Moving a task to another folder**
5. Moving means choosing a list (or "No list") of another folder, and always asks: who will be able to read it, and that old versions stay in the share's history.
6. The id is kept. Order: read both folders again, check the source, write the destination, remove the source. If removing fails, the new copy is taken back; if that fails too, both remain and are reported.
7. A move that would break the link rule, in either direction, is refused with the tasks concerned.
8. The same id in two folders: the restricted copy is shown and the other is a problem, with **Remove the other copy**. When the two differ in more than the list, the page first shows the fields that differ and asks (decided by the owner after Gate C).

**A folder that can't be used is never shown as empty**
9. Without permission, disconnected, or empty when it had files last time: *unavailable*, with **Try again**. The base and the others keep working.
10. While one is unavailable, deleting a person is refused (their tasks there are unknown), and what the device remembers of its alerts is not pruned. Its reminders do not come, and the page says so.
11. A folder is not attached when it is the base itself, has `settings.toml` or `people.toml` (it is a base of its own), or has a list id already in use (a copy of another folder). One inside the base is accepted with a warning: only separate permissions on it protect it.

**Rights**
12. Changing something needs the role from the base **and** a folder that can be written. The browser can't tell in advance that a share is read only, so the first refused write marks that folder read only until it is reopened.
13. On the board, a move that would renumber a task in a read-only folder is refused before anything is written.

**Reopening.** One click asks for the base, then for each folder whose permission is still `prompt`. Chrome 122 and later document a single question for all folders used before, and none for the installed application. If a further click is needed, the folder is *unavailable* with **Try again**, so the design does not depend on it.

### Experiment already done

Chrome 159, headless, three real folders: the handles survive a restart in IndexedDB, and all three return as `prompt`. Headless Chrome can't answer the question, so **"one answer is enough for all" is documented but not tried**. It is the first acceptance test of row 3.

### Rows, one at a time

Each row is one branch with requirements, code, tests, documents, UAT, SAST and DAST reports together; merged when green. I stop after each.

| Row | Content | Done when |
|---|---|---|
| **1** `feat/m9-workspace` | `workspace.js`, `model.js`, reading several folders, states, collisions; a second example folder | Zero, one and many folders; one gone, empty, blocked or copied never affects the others; with none attached, the existing tests pass unchanged |
| **2** `feat/m9-services` | Rules 1 to 8, 10, 12, 13 in the services | A failure at every step of a move leaves the task in at least one folder; every refusal and each role has a test; **no file of the base ever contains the id, title, list or folder name of a restricted record** (test over all services) |
| **Gate C** `fix/gate-c-folders` | Separate review of rows 1 and 2: leaks into the base, loss in a move, collisions | Findings fixed, each starting with a failing test; `documentation/Gate C Review.md` |
| **3** `feat/m9-shell` | Attach, detach, reopen, states, `ctx.canEdit`; `?demo&restricted` | Works in Chrome with real folders; the permission question tried by hand |
| **4** `feat/m9-alerts` | Joint alerts, worker snapshot, badge, calendars | Detaching removes that folder's titles from the snapshot at once; an unavailable folder forgets nothing |
| **5** `feat/m9-pages` | Forms, lists, board, calendar, filter by folder, settings | Each page drawn with none, one and many folders, read only, hostile folder name |
| **6** `docs/m9-audit` | Audit: SAST, DAST, traceability, then fixes | Report written, no high or medium finding open |
| **7** `docs/m9-release` | User Manual, Installation, Training, Presentation, Data Format, Shared Folder and Git, Plugging into ContractMgr2, UAT; version 1.2.0 | `tests/docs.test.js` and `tests/uat.test.js` pass |

New requirements continue the areas STO, TSK, LST, LNK, ALR, UI and SEC with the next free numbers.

**First step after approval:** branch `docs/m9-plan`: this plan into `PLAN.md` (milestone, State rows) and the table below into `plan_models.md`. The owner's uncommitted change in `TABS.code-workspace` is left alone.

### Verification

1. `npm test` before every commit. `../ContractMgr2` has an unfinished edit that fails 5 compatibility tests; until it is finished, they run against a copy of its last commit, as for 1.1.1.
2. `npm run smoke`, extended: `?demo&restricted`, plus real directory handles from the browser's private file system, which needs no permission question.
3. By hand in Chrome: base and restricted folder in two OneDrive or Dropbox shares; reopen after closing the browser; disconnect one; make one read only; move a task each way and search the base for its title.
4. Time to open with 5,000 tasks over three folders, against about one second today for one folder.
5. `strictdoc export`, ZAP baseline, semgrep.

### Limits, to be said in the manual

- What was once in the base stays in the share's history and in copies people already have.
- This device keeps the titles of coming reminders, and notifications show them, restricted ones too.
- Someone with only the base can delete a person or a task that a restricted task names; it then shows as not found.
- Text typed by hand in a base task's notes is not checked for restricted names.
- Restricted folders need Chrome or Edge.

### Models and effort

| Row | Model | Effort |
|---|---|---|
| Plan into `PLAN.md` | Opus 5.6 | high (this session) |
| 1 Workspace and model | Opus 5.6 | high |
| 2 Services | Opus 5.6 | high |
| Gate C: review | Fable 5.2 | high |
| 3 Shell | Opus 5.6 | medium |
| 4 Alerts and worker | Opus 5.6 | high |
| 5 Pages | Sonnet 5.6 | medium |
| 6 Audit | Fable 5.2 | high |
| 6 Fixes from the audit | Opus 5.6 | medium |
| 7 Documents, UAT, release | Sonnet 5.6 | medium |

Approving this plan only writes it into `PLAN.md`. Row 1 starts when you say so.

## M10: the owner's decisions on the open findings of the two audits

### Context

TABS is at version 1.3.1: `main` equals `origin/main`, 833 tests pass, no branch is unmerged. What the audits of M8 and M9 left open were six questions that only the owner could answer. They were answered on 2026-12-28:

| Finding | Question | Decision |
|---|---|---|
| M8 4 | Where TABS is published | It stays at `istabs.github.io/TABS/`. The applications of that account trust each other; ContractMgr's worker is corrected in its own project |
| M8 11 | Reminders from a hidden page | A hidden page reads the folder each minute, as a visible one does |
| M8 12 | A task added inside the lead time | When every reminder of a task falls before its creation, it reminds once, at the due moment |
| M9 19 | A restricted share that does not answer | A limit of 30 seconds for each reading of a restricted folder; it becomes unavailable ("did not answer"), with **Try again** |
| M8 34 | The workspace file and the path in `PLAN.md` | The file leaves the repository (the local copy stays); the path leaves line 5 of `PLAN.md`. History is not rewritten |
| M8 34 | The real company named in the example | An invented name |
| M8 35 | The copyright holder | ABS |
| M8 35 | The licence on the published site | `LICENSE` is published, and Settings shows the licence and a link to the repository |

The outcome: no finding of either audit is left "to decide", and version 1.4.0.

### First step after approval

Branch `docs/m10-plan`: this plan into `PLAN.md` (a section "M10" and its rows in State, which says the decisions), the rows below into `plan_models.md`. Nothing in the application changes. Merge with `--no-ff`.

Auto mode covers one row; stop after each row, report, name the next with its model and effort, and wait.

### Row 1: alerts (findings 12 and 11)

Two branches, each with its requirement, code, tests, documents and UAT.

#### `fix/remind-inside-lead-time` (finding 12)

- [app/js/domain/tasks/alerts-plan.js](app/js/domain/tasks/alerts-plan.js), `plan` (line 68 drops a reminder whose moment is before `created_at`). New rule: when a task has reminders and **none** survives that test, and it has a due date, one alert at its due moment (`moment(t.due, clock, 0)`, the `due_at` already computed there), unless that moment is itself before `created_at`. A task of which one reminder survives is as today. The key stays `task@moment`, so it merges with a reminder of zero minutes.
- Starts with a failing test in `tests/alerts-plan.test.js` (the case of the audit: "1 day before", added at 10:00, due tomorrow 09:00). Borders: no due date; no due time (the folder's `remind_at`); only fixed moments (`at`) in the past; one reminder before and one after creation; no `created_at`; `created_at` after the due moment (a clock that is ahead); the folder's default against the task's own reminders; default "none"; a repeating task; a task of a restricted folder (`folder` kept on the alert); two reminders that fall on the due moment.
- `ALR-0003` is amended (the sentence "a reminder at a moment before the task was created none").
- The calendar file needs no change: [app/js/domain/tasks/ics.js](app/js/domain/tasks/ics.js) writes every reminder and never had this rule. Confirm with a test that it stays so.
- Documents: `documentation/Alerts.md`, `documentation/User Manual.md` (line 131), `documentation/Training.md` where it speaks of reminders. UAT: a new `WEB-ALR` case.

#### `feat/hidden-page-reads` (finding 11)

- [app/js/main.js](app/js/main.js), lines 772 to 778: the clock of each minute calls `refreshNow` also when the page is hidden. Everything that makes `refreshNow` stand aside stays (`shell.dirty`, `handling()`, an open dialog, a reading or an action under way).
- To check while doing it: `refreshNow` says a toast when the folder changed or can't be read. On a hidden page that toast must not pile up minute after minute (the failure is already said once while it lasts; the "changed" one is to be said once when the page is seen again, or not at all).
- Tests in `tests/main-shell.test.js` (it already has a stand-in `visibilityState`): hidden and nothing changed; hidden and a task completed elsewhere (no notification for it); hidden and a task added elsewhere (it notifies); hidden with a form not saved (no drawing, the save still asks); hidden while dragging; hidden and the folder gone (said once); two tabs, one hidden (the hidden one closes only what it knew, `tidy` as today); a restricted folder that changed.
- `SYN-0001` is amended ("While the page is visible" goes); `ALR-0008` if its wording depends on it.
- Limits to say plainly in `documentation/Alerts.md` ("How punctual it is") and the manual: what the page knows is up to a minute old; a browser slows the clocks of a hidden page and may freeze or discard a tab, which then reads nothing; with TABS closed the worker still reminds from what the device last noted.
- Copy rule: ContractMgr2's `main.js` (line 873) has the same condition and no hidden reading, so there is nothing to copy; record the difference in `documentation/Architecture.md`.
- UAT: a new `WEB-ALR` case (two computers or two browsers on one folder, the window hidden).

### Row 2: a restricted folder that does not answer (finding 19)

Branch `feat/folder-time-limit`.

- [app/js/workspace.js](app/js/workspace.js), `readFolder` (line 185), which `_load`, `_refresh`, `_attach` and `retry` all use: the reading races a clock of 30 seconds (`opts.limit`, so that tests use a few milliseconds; the timer is cleared when the reading wins). When the clock wins: `f.failed = 'it did not answer in 30 seconds'`, and the folder is unavailable with the reason `failed`, which Settings and the bar already show with **Try again** ([app/js/main.js](app/js/main.js) line 203, [app/js/ui/pages/settings.js](app/js/ui/pages/settings.js) line 66). `messageOf` and `lossOf` gain the text.
- **The reading that answers late is the hard part.** `Repo.refresh` builds its state aside and commits at the end ([app/js/repo.js](app/js/repo.js) line 252), and `Repo._serial` queues every call behind the one that hangs. So: the pending reading is kept (`f.waiting`); while it has not settled, `readFolder` starts no other on that repository and the folder stays unavailable; once it has settled, its outcome (read, or failed) is taken at the next reading of the folders, inside the workspace's own `_serial`, never at the moment it arrives. Writes into the folder are already refused while `f.failed` is set (lines 335 and 378). `retry` reads aside with a new `Repo`, so **Try again** does not wait behind the hung call.
- The base has no limit: without it nothing can be shown. Writes have none either. Both are said in the manual.
- Starts with a failing test in `tests/workspace.test.js`, with a storage whose promises never settle. Borders: hangs at load, at refresh, at attach, at retry; answers just before and just after the limit; answers late with success, late with failure; several refreshes while it hangs (one reading only); a save into it meanwhile (refused, nothing written); a save into the base meanwhile (works); a move into or out of it; two folders, one hangs; it hangs after it was read (the page keeps what was read); detach while it hangs (a late answer changes nothing); the folder's alerts (the worker keeps its last reminders, as for any unavailable folder). `tests/folders-random.test.js` gains a storage that sometimes hangs.
- A new STO requirement (a restricted folder that does not answer); `STO-0049` refers to it.
- Documents: `documentation/User Manual.md` (line 165, which today says to disconnect and reload), `documentation/Installation.md` (slow shares: a share that fetches its files when read may need **Try again**), `documentation/Architecture.md`, `documentation/M9 Audit.md` (19: fixed). UAT: a new `WEB-STO` case.

### Row 3: the public repository, the licence, the documents and the release (findings 34, 35 and 4)

#### `chore/public-repository` (34, and the holder of 35)

- `git rm --cached TABS.code-workspace` and `*.code-workspace` in `.gitignore`. The owner's local file, with its uncommitted change, is not touched.
- `PLAN.md` line 5: "The project folder" in place of its path. Search the tracked files once more for `/Users/`.
- `example/tasks/items/1.toml`: "o contrato da Adobe" becomes an invented supplier; then `npm run gen-example` (it writes `app/js/example-data.js`) and `npm run stamp`. A test in `tests/audit-m8.test.js` that no tracked file has an absolute path of a person's computer.
- The holder: "Copyright © 2026 ABS" in `README.md` beside the licences, in `documentation/README.md` for the documents (CC BY 4.0 asks for the name to credit), and `"author": "ABS"` in `package.json`. The text of `LICENSE` itself is not changed.

#### `feat/licence-notice` (the rest of 35)

- Published as `LICENSE.txt`, so that the hosting serves it as text: `.github/workflows/pages.yml` copies `LICENSE` to `_site/LICENSE.txt`, and [serve.js](serve.js) answers `/LICENSE.txt` with the same file (its `PUBLIC` set and `tests/pages-workflow.test.js`, which compares the two, change together; `tests/serve.test.js` for the new path and for what it must still refuse).
- Not added to the worker's files: `tools/stamp.js` fingerprints files by name and there is no `LICENSE.txt` on disk. Check that `sw.js` passes the request on to the network, and say in the manual that the licence needs a connection.
- [app/js/ui/pages/settings.js](app/js/ui/pages/settings.js), beside "Version" (line 109): the holder, "EUPL-1.2" linking to `LICENSE.txt`, and "Source" linking to `https://github.com/istabs/TABS`, built with `html` (`https:` is an accepted `href`), `target="_blank" rel="noopener noreferrer"`. Tests in `tests/ui-pages.test.js` for each role and for the folder open read only.
- A new UI requirement. ContractMgr2 has no such notice to copy; record it in `documentation/Architecture.md`. Documents: `documentation/Installation.md` (what is published), `documentation/User Manual.md` (Settings). UAT: a new `WEB-UI` case.

#### `docs/m10-release` (finding 4, the audits, the State)

- `documentation/M8 Audit.md`: 4 decided (it stays, and why), 11 and 12 fixed, 34 and 35 done, in "What was done about it". `documentation/Plugging into ContractMgr2.md` and `documentation/Installation.md`: the applications of one address trust each other, and what ContractMgr's worker must change (delete only the caches with its own prefix). That correction is made in ContractMgr's project, in another session: nothing is written there from here.
- `documentation/Presentation.md` and `documentation/Training.md` where they speak of what changed; `PLAN.md` State.
- Then `chore/bump-1.4.0`: `npm run bump -- minor`.
- Push only when asked.

### Security reports

Each row writes `documentation/security/sast-report-<date>-m10-<topic>.md` and `dast-report-…`, saying plainly what was not run. Known beforehand as not runnable in headless Chrome: a real hidden window with the browser's own slowing of clocks, a real share that hangs, the published site with `LICENSE.txt`.

### Verification

1. `npm test` before every commit; no red tree. `tests/docs.test.js` covers the new UIDs, `tests/pwa.test.js` the fingerprint after `npm run stamp`.
2. `npm run smoke` at the end of each row: every route, light and dark, no console error and no refusal by the policy.
3. `strictdoc export . --output-dir <outside the project>`: no requirement without a relation.
4. By hand against `npm start`, at the end:
   - a task added now, due tomorrow morning, with "1 day before": it shows under Coming, at its due moment;
   - two browsers on one folder, one hidden: complete a task in the other, and the hidden one does not notify of it;
   - Settings: the licence opens, the link to the repository opens in another tab;
   - `git ls-files | grep code-workspace` gives nothing, and the local file is still there.
5. With `../ContractMgr2` present: `tests/contractmgr2-compat.test.js` green; nothing written there.

Not verifiable here: a share that really hangs (its acceptance case is walked by hand), and the published site until the owner asks for a push.

### Models and effort

| Phase | Model | Effort |
|---|---|---|
| M10 plan into `PLAN.md` and `plan_models.md` | Sonnet 5.6 | medium |
| M10 row 1 Alerts: inside the lead time, the hidden page | Opus 5.6 | high |
| M10 row 2 A restricted folder that does not answer | Opus 5.6 | high |
| M10 row 3 Public repository, licence, documents, release 1.4.0 | Sonnet 5.6 | medium |

Rows 1 and 2 are at high effort by the rule of `plan_models.md`: a reminder that never fires, or a late reading taken at the wrong moment, shows no error.

Approving this plan only wrote it into `PLAN.md`. Row 1 starts when you say so.

## M11: the journal of a task

### Context

TABS 1.4.0 keeps only the present state of a task: who moved the due date, who took it over and why it waits is known to nobody. The owner asked for a journal per task, in which every change is noted by itself and people write entries too. The owner's decisions, 2026-12-28:

| Question | Decision |
|---|---|
| What is noted by itself | Every change: state, due date, assignee, list and the rest |
| Who writes | People write entries too |
| Where it is kept | **A file of its own per task**, `tasks/journal/<id>.toml`, not in the task's file |
| Who corrects or deletes a written entry | Its author and administrators. What was noted by itself is never changed in the application |
| A task leaves a restricted folder | Ask each time: without the journal (proposed) or with it. Without it, the journal is lost |
| The notes change | Only that they changed, by whom and when; not the old text |

The outcome: version 1.5.0, in which each task shows its history. Task files keep their format, so TABS 1.4.0 and ContractMgr2 1.15.1 go on writing them.

### Design

#### The file

`tasks/journal/<id>.toml`, `<id>` being the task's. A new kind `journal` in `SCHEMAS` ([toml-io.js](app/js/toml-io.js)), with two lists, as ContractMgr2 separates `[[journal]]` from `[[events]]`:

| List | Fields | Sorted |
|---|---|---|
| `[[entries]]` (people) | `id` (required), `at` (required), `by`, `by_name` (max 200), `text` (required, not blank, max 5000, plain text with `[[links]]`), `edited_at`, `edited_by`, `edited_by_name` (who corrected it last: added on 2026-12-29, by the owner's decision) | by `at`, then `id` |
| `[[changes]]` (noted) | `at` (required), `by`, `by_name`, `field` (choice, required), `from`, `to` (texts, max 300) | by `at`, stable |

- `by_name` keeps the author readable after the person is deleted (ContractMgr2's `author_name`). It is the person's reference.
- `from` and `to` are written as a person reads them, so that nothing dangles later: the name of the list, the reference of the assignee, the day, the choice. A longer text is cut to 300 with "…".
- The file is created with the first change or entry. "Created" is not written: the page derives it from the task's `created_at` and `created_by`. So a new task is still one write, and existing tasks need no migration.

#### What a change is

A new pure module `app/js/domain/tasks/journal.js`: `changesOf(before, after, names)` compares two versions of a task and returns the lines. No service says what it did; the difference does, so no action can forget.

| Difference | Line |
|---|---|
| `status` | `status`, from and to |
| A repeating task completed and moved on | one line `completed`, from the old due date to the new one; the dates, ticks and reminders that moved with it give no line of their own |
| title, list, priority, start, due, due_time, assignee, repeat, archived | one line each, from and to |
| tags, links, reminders | one line each: what was added and what was removed |
| checklist | one line for each item added, removed, renamed, ticked or cleared |
| notes | `notes`, with no text |
| `position` | nothing: neither the task dragged within its column nor its neighbours |

Undoing a completion keeps the line of the completion and adds `undone`.

#### Writing: the task first, then its journal

- A change given to `repo.save` may carry `note: function (before) { return lines; }`. In `_write` ([repo.js](app/js/repo.js)), under the same lock and in the same turn of the queue, after the task is written, the journal is read **as it is in the folder at that moment**, the lines are added and it is written. `before` is the task as the folder had it, not as the page had it: after "Overwrite" the journal says what was really replaced.
- A journal is therefore never a conflict, never "overwritten", and what someone else added is kept. No difference, no reading or writing of it.
- **The journal never makes a save fail.** Whether it can be written is not known beforehand and does not hold the task back. When it can't be (blocked, in use, over 5 MB, disk full), the task is saved, the lines wait in memory (`repo.unnoted`), are tried again with the next save and at each refresh, and the page says "Saved. Its journal could not be written: …". Closing the page then loses them; the message says so. This is the price of the second file and goes into the manual.
- `STO-0020` is amended: the journal is the exception to "all files checked before the first is written".

#### Reading: only when shown

- The journals are **not** read with the folder: opening and the refresh of each minute cost no more than now. `_scan` lists `tasks/journal/`, and the names are checked. `roleOf` gives a new role `journal`: known by its name, not read, not in `repo.files`.
- `repo.journal(id)` reads one, when the page or panel of a task is shown and again after each refresh. Its problems are shown in that section, not under Problems.
- Under Problems, from the name alone: a name that is not an id or looks like a synchronisation client's copy; a journal whose task is not there (warning); a journal in another folder than its task's (warning, naming who can read it).

#### Restricted folders

- A journal is always written in the folder of its task. `guard` ([workspace.js](app/js/workspace.js)) refuses any other (`SEC-0008` amended).
- A line never names a list of a restricted folder other than the task's: the name is left out.
- **Into a restricted folder from the base:** the journal goes along, always, and the old one is removed.
- **Out of a restricted folder** (to the base or to another one): when it has a journal, the question that exists (`Moving`) says how many entries and changes it has and offers **Move without the journal** (first), **Move with the journal**, **Cancel**. Without it, the new journal holds one line, `folder`, with no name of folder and none of the other changes of that save; the old one is removed. A journal that can't be read refuses the move, since nobody can say what it holds.
- The order: the task moves as today (`_move`, `_undo` unchanged), then the journal is written in the new folder and read back, then removed from the old one. A failure there says that the task moved and its journal did not, as `CalendarLeft` does, and Problems keeps showing the file left behind.
- `remove_copy`: the journal of the copy removed is joined to that of the task kept (entries by id, changes by equality), and the question says so. An unfinished move thus loses nothing.
- `delete_task`: the task, then its journal. The question says the journal goes too.

#### Written entries

In a new `app/js/services/journal.js`: `add_entry`, `edit_entry`, `delete_entry`. Adding needs `editor`; editing and deleting need the author (same person, not nobody) or `admin`. The entry must still be what the page showed, or `Changed` (`STO-0047`). They write the journal only, so an entry never conflicts with a change to the task. A corrected entry keeps who wrote it and says who corrected it last, and when.

#### The page

In `task-form.js`, section **Journal** on the task's page and in the panel, after the notes:

- a box and **Add** (who can edit the task), then the rows, newest first: "2 Jan 09:12, CSA: Due 8 Jan → 15 Jan". Changes of one save are one row. Written entries stand out, show "edited" when they were, and have Edit and Delete for who may;
- **All / Written only**, and the first 50 rows with **Show all**;
- drawn at once with "Reading the journal…" and filled when it arrives. What is typed in the box survives the refresh and is asked about before it is lost (`shell.dirty`, `again`).

"Past completions" stays as it is: it also covers what happened before this version.

#### Left out on purpose

Search inside journals, a journal of lists or people, pictures and formatted text, alerts about entries, a page of recent activity, undo from the journal, a limit of age. A change made by hand in a file, or by a version that does not know the journal, is not noted.

### First step after approval

Branch `docs/m11-plan`: this plan into `PLAN.md` (section "M11", State rows, replacing "asked for, not planned"), the rows below into `plan_models.md`. Merge with `--no-ff`. New requirements are named without numbers until they exist.

Auto mode covers one row; stop after each, report, name the next with model and effort, and wait. **No push between row 1 and the end of row 4:** a push publishes, and journals would be written that no page shows.

### Row 1: format, comparison, repository

Branch `feat/journal-format`.

- `toml-io.js`: the schema, `FOLDERS`, `kindOf`, `roleOf`, `copyOf`, `pathFile`. New `domain/tasks/journal.js`: `changesOf`, `add`, `join`, `rows` (newest first and grouped, after ContractMgr2's `services/journal.js` `rows`).
- `repo.js`: `note`, `journal(id)`, `changeJournal(id, fn)`, `unnoted`; the pattern is `saveCalendar`. `model.js`: the problems by name.
- `demo-dates.js` already moves dates by schema: a test that it does for journals, and the days written in their lines. `gen-example.js` takes role `toml` only: add `journal`. `example/` and `example-restricted/` gain a journal each.
- `tests/contractmgr2-compat.test.js` expects no problem under `tasks/`: with a journal in the folder, ContractMgr2 1.15.1 reports the folder `tasks/journal` once. The test states exactly that problem, accepts none, and checks that tasks are still written.
- Tests: each field and each border (empty to value and back, texts of 300 and 301, emoji cut in half, two items with the same text, nothing changed); hostile and broken files; journal in use, full disk, 5 MB; lines that wait and are written later; "Overwrite"; two tabs adding at once; a save of several tasks. A folder with 5,000 journals opens without reading one.
- Amended: `TSK-0005`, `STO-0020`, `STO-0028`, `LNK-0002`. New: the file, what is noted, that a failure is said.
- `documentation/Data Format.md` (compared with the schemas by a test), `Architecture.md`.

### Row 2: services and folders

Branch `feat/journal-services`.

- `services/tasks.js`: `change(t)` carries the `note`, so every action has it; `undo_complete`, `move_to_folder`, `delete_task`, `remove_copy`. New `services/journal.js`.
- `workspace.js`: `note` through `_save` and `_saveIn`, `journal`, `changeJournal`, the journal after `_move`, the guard.
- Tests: every action gives the lines expected; the exact lists of writes in `tests/services-tasks.test.js` are updated; each role and each author, nobody included; an entry changed or deleted elsewhere; all four directions of a move, each with a failure at each write; both answers and none; the journal unreadable. `folders-random.test.js` gains journals, with the rule that **no text of a restricted folder's journal is ever in another folder unless "with" was chosen**.
- Amended: `TSK-0012`, `TSK-0013`, `STO-0050`, `SEC-0008`. New: written entries and who changes them; the journal when a task moves.

### Gate D: review of rows 1 and 2

Branch `fix/gate-d-journal`, before any page is built on it. What to look for: a line lost without a message, a line that says what did not happen, text of a restricted folder elsewhere, a save held back by its journal. Each defect fixed from a failing test; `documentation/Gate D Review.md`.

### Row 3: the page

Branch `feat/journal-page`: the section, the entry's edit page (`#/tasks/<id>/journal/<entry>`), the three-way question (`dialog.js` `ask`, `ui/errors.js`, `main.js` `failed`), the message about lines not written, styles in light and dark. New scripts go into `index.html` and `sw.js`, then `npm run stamp`. Tests with the stand-in page: a journal that arrives after the person left; typing during a refresh; viewer, read-only folder, panel; markup in entries, names and `from`/`to`. `tools/smoke.js` gains: change a date, write an entry, correct it, move out of a restricted folder.

### Row 4: documents, example, UAT, release 1.5.0

Branches `docs/m11-release`, `chore/bump-1.5.0`.

- User Manual, Training, Presentation, Installation, Architecture, and the UAT cases. To say plainly: a journal helps people remember and is no proof, since "Who am I?" is a choice and anyone with the folder can edit the file; what is not noted; two people who change one task in git clones get a conflict in its journal, not in the task.
- `Plugging into ContractMgr2.md`: what ContractMgr2 must copy. Until then it shows one problem for the folder, does not note its own changes, and leaves the journal of a task it deletes. That is done in its own project, in another session: nothing is written there from here.
- Push only when asked.

### Security reports

Every row writes `documentation/security/sast-report-<date>-m11-<topic>.md` and `dast-report-…`, saying what was not run. New surface: text of other people shown on the page, a new file read from the folder, and what leaves a restricted folder.

### Verification

1. `npm test` before every commit (870 pass today). `npm run smoke` at the end of rows 3 and 4. `strictdoc export` outside the project: no requirement without a relation.
2. By hand with `npm start` on a copy of the example: change date, assignee and list in one save (one row, three changes); complete a repeating task and undo it; write, correct and delete an entry; try as another editor (refused) and as administrator.
3. Make `tasks/journal/` read only and save a task: it is saved, the message appears, and after the permission is back the line is written.
4. Two browsers on one folder add an entry to one task: both are there.
5. Move a task out of a restricted folder with each answer, then search the base folder for a word of the journal.
6. Open the folder with TABS 1.4.0 (`git worktree` of its commit, outside the project): tasks are written; one problem for `tasks/journal`.

Not verifiable here: a real synchronisation client with two computers. It goes into the UAT.

### Models and effort

| Phase | Model | Effort |
|---|---|---|
| M11 plan into `PLAN.md` and `plan_models.md` | Sonnet 5.6 | medium |
| M11 row 1 Format, comparison, repository | Opus 5.6 | high |
| M11 row 2 Services and folders | Opus 5.6 | high |
| Gate D: review of rows 1 and 2 | Fable 5.2 | high |
| M11 row 3 The page | Opus 5.6 | medium |
| M11 row 4 Documents, example, UAT, release 1.5.0 | Sonnet 5.6 | medium |

Rows 1 and 2 are at high effort by the rule of `plan_models.md`: a line that is missing, or that reached the wrong folder, shows no error.
