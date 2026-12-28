# DAST report, 2026-12-28, M9 row 7: documents and release 1.2.0

**Environment (what was really tested):** version 1.2.0 of the branch `docs/m9-release`, on the local server of this computer, with headless Google Chrome.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational, accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |

**Not tested:** the steps of Training module 8 and the acceptance tests WEB-SYN-006 and WEB-SYN-007 were written and not walked; no folder chooser, permission question, real share or synchronised folder, share that is read only, real notification, Edge, Windows or screen reader. An update of an installed 1.1.1 to 1.2.0 was not tried in a browser (the update itself is covered by `tests/pwa.test.js`).
