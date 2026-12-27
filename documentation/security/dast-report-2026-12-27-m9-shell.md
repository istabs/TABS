# DAST report, 2026-12-27, M9 row 3: restricted folders in the shell

**Environment (what was really tested):** the branch `feat/m9-shell`, served by `serve.js` on this computer, in headless Google Chrome. The folders are real directory handles of the browser's own file system, given to the page in place of the folder chooser; they need no permission question.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 32 places), accepted as in M0 |
| `npm run smoke`, now with restricted folders | all well, no console error and nothing refused by the policy |
| `?demo&restricted` | 13 tasks, no problem; every address drawn with a task of the restricted folder; detached, 10 |
| Attaching the data folder itself, and another data folder | refused with the reason, nothing attached |
| Attaching a restricted folder, then the same one again | attached; refused the second time |
| A task given a list of that folder in its form | asked first; then its file is only in the restricted folder |
| The page loaded again | both folders open, from the handles kept in IndexedDB |
| The restricted folder removed while open | said above the page, with Try again; the base goes on |
| Detached | gone from the page and from what the browser remembers |
| Time to open 5 000 tasks, median of 3 | one folder 0.85 s; three folders 0.78 s |

No active scan was run: the server only serves static files.

**Not tested, to be done by hand:** the folder chooser and the browser's permission question, and so whether one answer is enough for every folder (WEB-STO-012); a share that is read only, and the error Chrome gives for it (WEB-STO-015); a shared or synchronised folder; Edge; Windows.
