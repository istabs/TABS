# SAST report, 2026-12-27, M2 second row: quick add, filters, board, calendar, links

**Scope:** `app/js/domain/tasks/quick-add.js`, `filters.js`, `board.js`, `calendar.js`, `links.js`. They read records that other people and programs write, and text a person types; none touches the page, the folder or the network.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy; every script parses) | pass |
| Tests of hostile and border input in `tests/quick-add.test.js`, `filters.test.js`, `board.test.js`, `calendar.test.js`, `links.test.js` | pass |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in this row; due at Gate B |

**Checked by those tests**

- LNK-0003: the notes give pieces of text and the names of routes, never markup; a task id such as `constructor` names nothing; thousands of unclosed `[[` are read without delay.
- TSK-0009: what is not understood stays in the title, so nothing typed is dropped.
- BRD-0002: every new position is a whole number a file can hold, at the ends of the range included.

**Open:** nothing known. The pages of M4 and M5 must show these values through `ui/html.js` (SEC-0004).
