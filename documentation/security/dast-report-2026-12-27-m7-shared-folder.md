# DAST report, 2026-12-27, M7: shared folder and the seam for ContractMgr2

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8797`, `npm run smoke` and a script driving headless Chrome on this computer, on the code of the branch before its commit.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 29 places), accepted as in M0 |
| `tests/serve.test.js` | passes |
| `npm run smoke`, on the demonstration | all well, no console error and nothing refused by the policy |
| A folder in the browser's own file system, files changed behind the open page, then 63 seconds | the new task shows by itself; the file given merge marks inside its notes is left out and listed in Problems with its line; no console error |

No active scan was run: the server only serves static files. Not tested: a shared drive, a sync client, a real git merge, a disconnected drive, Safari and Firefox.
