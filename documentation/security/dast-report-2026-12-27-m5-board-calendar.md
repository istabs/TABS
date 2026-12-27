# DAST report, 2026-12-27, M5: board and calendar

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8798` and `npm run smoke` on this computer, on the code of the branch before its commit.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 35 places), accepted as in M0 |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files) | passes |
| `npm run smoke`: headless Chrome with real clicks, keys and drags, on the demonstration | every address drawn, light and dark; a task added, completed and reopened; dragged to another column, before another card and onto itself; moved with the keyboard, the focus staying; done and undone; dragged and moved in the calendar; moved beside the open side panel; no console error and nothing refused by the policy |
| The same, 390 points wide | eight addresses, the board and the calendar among them, do not scroll sideways |

No active scan was run: the server only serves static files. Not tested: dragging in Safari and Firefox, a real touch screen, a folder chosen by hand, a network drive, a screen reader.
