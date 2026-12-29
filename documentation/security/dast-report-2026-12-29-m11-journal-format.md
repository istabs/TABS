# DAST report, 2026-12-29, M11 row 1: the format of the journals

**Environment (what was really tested):** the branch `feat/journal-format`, served by `serve.js` on this computer, in headless Google Chrome. The example now has two journals; no page shows them.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider: 73 addresses; AJAX spider: 2 681) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 30 places), accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |
| TABS 1.4.0 (its code, in Node) on a folder with journals | one problem, for the folder `tasks/journal`; a task is saved and the journal is not touched |
| ContractMgr2 1.15.1, the same (`tests/contractmgr2-compat.test.js`) | the same |

No active scan was run: the server only serves static files.

**Not tested:** a journal written in the browser on a real folder. Nothing of the application writes one before row 2; the storage was the one in memory.
