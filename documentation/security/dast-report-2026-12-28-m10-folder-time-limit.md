# DAST report, 2026-12-28, M10 row 2: a restricted folder that does not answer

**Environment (what was really tested):** the branch `feat/folder-time-limit`, served by `serve.js` on this computer, in headless Google Chrome. The folders are real directory handles of the browser's own file system. **The hang is imitated:** the listing of the restricted folder was replaced in the page by one that waits; no real share was made to hang.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider: 71 addresses; AJAX spider: 1 927) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 31 places), accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |
| The page reloaded with its restricted folder hanging, with the real 30 seconds | after three seconds it says that it waits; it opened 30.5 seconds after the reload began, with the tasks of the data folder and the notice "did not answer in 30 seconds", with **Try again** |
| A task of the data folder changed meanwhile | saved |
| Two more readings while it hangs | neither waits, and at most one call is made |
| The folder answers | at the next reading its tasks show and the notice is gone |

No active scan was run: the server only serves static files. The probe of the hang was a script of its own, not kept in the project.

**Not tested, to be done by hand:** a real network drive or synchronised folder that hangs (WEB-STO-025), and whether the browser then keeps other calls to files waiting behind it, which would hold the data folder too; Edge; Windows.
