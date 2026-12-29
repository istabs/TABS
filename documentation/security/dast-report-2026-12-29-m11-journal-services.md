# DAST report, 2026-12-29, M11 row 2: the journal in the services and between folders

**Environment (what was really tested):** the branch `feat/journal-services`, served by `serve.js` on this computer, in headless Google Chrome.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider: 74 addresses; AJAX spider: 2 611) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments), accepted as in M0 |
| `npm run smoke` (tasks added, completed, dragged and moved to another day, on the demonstration, in memory) | all well, no console error and nothing refused by the policy |

No active scan was run: the server only serves static files.

**Not tested:** a journal written by the browser in a real folder on the disk, or through a real synchronisation client; the question with three answers in a real browser (its buttons and answers were tested with the stand-in page). Both are for row 3 and the UAT.
