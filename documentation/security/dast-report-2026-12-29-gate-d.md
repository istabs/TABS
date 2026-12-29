# DAST report, 2026-12-29, Gate D: review of the journals of the tasks

**Environment (what was really tested):** the branch `fix/gate-d-journal` with all its fixes, served by `serve.js` on this computer, in headless Google Chrome.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider: 74 addresses; AJAX spider: 1 995) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments), accepted as in M0 |
| `npm run smoke` (tasks added, completed, dragged and moved to another day, on the demonstration, in memory) | all well, no console error and nothing refused by the policy |

No active scan was run: the server only serves static files.

The gate changed no page and nothing the server sends: what it changed is reached through the repository, and was tried there, with the stand-in folders of the tests (see [the SAST report](sast-report-2026-12-29-gate-d.md)).

**Not tested:** a journal written by the browser in a real folder on the disk; a folder that stops answering, a share that is read only and a `tasks/journal` that can't be listed, as a real disk or a real synchronisation client gives them (each was given by a stand-in folder that fails in that way); two computers on one folder. These are for row 3 and the UAT.
