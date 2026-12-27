# DAST report, 2026-12-27, M3: services

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8790` on this computer.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 32 places) |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files; STO-0009) | passes |
| Headless Chrome, the services on a real folder of the browser's private file system: people, roles, lists, quick add, completing, undoing, moving, deleting | as expected; a change made by a second repository on the same folder is a conflict, a viewer is refused, a list and a person in use are not deleted; no console error or policy refusal |
| The same with 1 000 tasks | a save 4 ms; one that links to a person, and so reads the folder again, 0.16 s; a move on a board with no room between positions, 0.8 s |

The informational alert is accepted, as in M0. No active scan was run: the server only serves static files. A folder on a disk chosen by hand was not tested (it needs a click), nor a network drive. No page uses the services yet (M4).
