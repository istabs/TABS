# DAST report, 2026-12-28, M9 row 5: pages with restricted folders

**Environment (what was really tested):** the branch `feat/m9-pages`, served by `serve.js` on this computer, in headless Google Chrome. The folders are real directory handles of the browser's own file system, given to the page in place of the folder chooser; they need no permission question.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 29 places), accepted as in M0 |
| `npm run smoke`, extended with the rows below | all well, no console error and nothing refused by the policy |
| A restricted task ticked and unticked from the list | written in its folder |
| The board and the form with a restricted folder | the folder is marked; the form says "Kept in…" and says it again when the list changes |

No active scan was run: the server only serves static files.

**Not tested, to be done by hand:** removing a copy that differs in a real browser (tested in Node), a share that is really read only (WEB-STO-021), the folder chooser, a shared or synchronised folder, Edge, Windows, a screen reader.
