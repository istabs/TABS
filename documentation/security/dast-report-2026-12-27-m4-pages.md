# DAST report, 2026-12-27, M4, second row: the pages

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8796` on this computer, on the code of the branch before its commit.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 29 places). The one error in ZAP's log is its own Firefox profile |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files) | passes |
| Headless Chrome with real clicks and keys, on the demonstration | a task added in one line, completed and undone; a search; the form of a new task with two lines and a reminder; a line ticked; a task saved again with nothing changed is unchanged; the side panel and a tick in it; a list moved and added; the organisation and reminder defaults saved; no console error and nothing refused by the policy |
| The same, 390 points wide | Today, Tasks, a task, its form, Lists, People and Settings do not scroll sideways (People did, before its table was given a box of its own) |

No active scan was run: the server only serves static files. Not tested: a folder chosen by hand in the browser, a network drive, Safari and Firefox, a screen reader.
