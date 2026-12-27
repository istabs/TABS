# DAST report, 2026-12-27, M9 row 1: several folders as one

**Environment (what was really tested):** the branch `feat/m9-workspace` over version 1.1.1, served by `serve.js` on this computer, in headless Google Chrome 159. The pages do not use the workspace yet: it was called from the page's console, on folders of the browser's own file system.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 31 places), accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |
| A base and two restricted folders, one of them empty: attached, a restricted task changed | read as one; written in its own folder |
| Every list of the model asked to be written in the base | refused; the file of the base has nothing of the restricted folder |
| A restricted folder removed while in use | unavailable, with the reason; its tasks still shown, a save in it refused, the base open |
| 5,000 tasks, middle of three times: one folder, and the same number in three | opens in 0.85 s and 0.85 s; read again in 0.44 s and 0.38 s |

No active scan was run: the server only serves static files.

**Not tested:** a shared or synchronised folder; a share that is read only, and the error Chrome gives for it; the permission question for several folders (row 3); Edge; Windows.
