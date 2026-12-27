# DAST report, 2026-12-27, Gate C: restricted folders

**Environment (what was really tested):** the branch `fix/gate-c-folders`, served by `serve.js` on this computer, in headless Google Chrome 159. The pages do not open several folders yet: the workspace and the services were called from the page's console, on folders of the browser's own file system.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 30 places), accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |
| One real folder attached twice, through two handles | every task shown as a task and its copy. "Remove the other copy" and a move to "the other folder" are refused, say that the two may be one folder, and the file is still there |
| A restricted task saved with the base as its folder; people saved into a restricted folder | refused, nothing written |
| A task with a link to a task that is not found, moved out of its restricted folder | refused, naming the link |
| A copy in the base whose task was deleted in the restricted folder meanwhile | not removed: it is the task now |
| Quick add that names a list while an attached folder can't be joined | nothing added, and it says why; without a list it goes to the base |
| A move through an object made from the workspace, then a change of the task | the change is written in the restricted folder; the base has no file of the task |
| The last task of a restricted folder deleted | the folder stays open |

No active scan was run: the server only serves static files.

**Not tested:** a folder chosen by hand; a shared or synchronised folder, and two devices on it; a share that is read only; Edge; Windows.
