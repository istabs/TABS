# DAST report, 2026-12-27, M9 row 2: the services over several folders

**Environment (what was really tested):** the branch `feat/m9-services` over version 1.1.1, served by `serve.js` on this computer, in headless Google Chrome 159. The pages do not open several folders yet: the services were called from the page's console, on folders of the browser's own file system.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 32 places), accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |
| A task moved from the base to a restricted folder | asked first; then only in the restricted folder |
| Quick add with a list of the restricted folder, and with its name misspelled | written there; refused, nothing written |
| Every file of the base read after a move, a quick add, a new restricted list and both calendars | nothing of the restricted folder |
| A move whose old file can't be removed | the new copy taken back; the task only where it was; the reason said |
| The task moved back to the base | only in the base, no problem reported |

No active scan was run: the server only serves static files.

**Not tested:** a shared or synchronised folder, where another program may hold a file in the middle of a move; a share that is read only, and the error Chrome gives for it; Edge; Windows.
