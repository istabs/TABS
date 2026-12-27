# SAST report, 2026-12-27, M5: board and calendar

**Scope:** `ui/drag.js`, `ui/pages/board.js`, `ui/pages/calendar.js`, `tools/smoke.js`, what moved from `task-lists.js` to `task-views.js`, and the changes to `tasks.css`, `index.html` and `sw.js`.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy; every script parses) | pass |
| `tests/ui-board.test.js`, `ui-calendar.test.js`: none, one, many, over the limits, each role, read only, hostile text and addresses | pass |
| Each guard switched off in turn, in a copy (33 changes) | 32 make a test fail. The other repeats a check of the service (a task put on the day it has writes nothing) |
| `strictdoc export` | no error |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in this milestone; the audit of M8 covers it |

**Checked by those tests**

- BRD-0004: only what was picked up on the same page is taken. A file, a text or something from another window dropped on the board does nothing, and nothing is read from what is dropped.
- UI-0036: a viewer, or a folder open for reading only, has nothing to drag and no arrows. The services refuse the move again.
- SEC-0004: titles, tags, lists and people are text; the month, the week and the filters of the address are checked or escaped before they are shown.
- BRD-0003, STO-0006: the moves use the services of M3 unchanged, with their questions about a change made elsewhere.

**Known limits:** a folder read again while a task is being dragged ends the drag; nothing is written.
