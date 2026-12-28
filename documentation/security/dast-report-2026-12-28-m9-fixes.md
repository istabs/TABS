# DAST report, 2026-12-28, M9 row 6: fixes from the audit

**Environment (what was really tested):** the branch `fix/m9-audit`, on the local server of this computer, with headless Google Chrome; the folders are directories of the browser's own file system. The findings are in [M9 Audit](../M9%20Audit.md), by number.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (AJAX spider: 2 371 addresses) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 31 places), accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |
| Finding 1 through the real controls: a new task in Board, the folder removed, Save twice | both refused; nothing in the base |
| Finding 2 (a), two tabs: Detach in tab 1, then a task added in tab 2 | tab 2 has no restricted folder any more; the snapshot for the worker has only tasks of the base |
| Finding 2 (b), two tabs: Board attached in tab 1, the quick add with `^` and its list in tab 2 | tab 2 says that the folder was attached in another tab and keeps the task in Board; nothing in the base |
| The hostile restricted folder of the audit | nothing ran, no element injected, no refusal by the policy, no error |
| The session of the audit through all pages, then every file of the base searched | nothing of the restricted folder in the base, nor in the browser after detaching |

The hostile folder and that session ran before the last small changes (tests, comments and four lines of `alerts.js`, `idb.js`, `model.js` and `lists.js`); everything else in the table ran on the final code.

**Not tested:** what the audit did not test, for the same reasons: the folder chooser and the permission question; a real disk, network drive or synchronised folder; **a share that is read only, and the name of the error Chrome gives for it** (note 22); a real click on a notification and the worker woken by the browser; Edge; Windows; a screen reader. A reminder put off from a real notification of an unavailable folder (9) was tried only in the tests.
