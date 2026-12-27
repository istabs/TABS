# DAST report, 2026-12-27, M4, first row: the shell

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8793` on this computer, on the code as committed.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 30 places) |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files; STO-0009) | passes |
| Headless Chrome with real clicks and keys, on the demonstration | every address drawn in the light and the dark theme; no console error and nothing refused by the policy |
| The same, with three trial pages (list, detail, form) put in from the test, since the pages come in the second row | a task completed and undone from the toast; a box ticked and unticked; the focus and quick add kept; a filter in the address; the side panel; a refused form with the focus on the wrong field; a change made elsewhere asked about, Escape, Reload and "Put back what I typed" with the other person's change kept; a link, and closing the page, asked about while something is typed; a save made to take 0.9 s says it is working |
| The same, 390 points wide | nothing scrolls sideways (it did, before the menu was made to wrap) |

The informational alert is accepted, as in M0. No active scan was run: the server only serves static files. Not tested: a folder chosen by hand in the browser (it needs a click), a network drive, Safari and Firefox, a screen reader.
