# DAST report, 2026-12-29, M11 row 4: documents and release 1.5.0

**Environment (what was really tested):** version 1.5.0 of the branch `chore/bump-1.5.0`, on the local server of this computer, with headless Google Chrome.

| Probe | Result |
|---|---|
| OWASP ZAP baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational, accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |

**Not tested:** Training module 9 and the acceptance tests WEB-STO-026, WEB-STO-027, WEB-TSK-008 to 011, WEB-SYN-008 to 010 and WEB-SEC-005 were written and not walked; no folder chooser, real share or synchronised folder, journal held by another program, two computers, Edge, Windows or screen reader. An update of an installed 1.4.0 to 1.5.0 was not tried in a browser (the update itself is covered by `tests/pwa.test.js`).
