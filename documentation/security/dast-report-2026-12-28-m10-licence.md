# DAST report, 2026-12-28, M10 row 3: the licence

**Environment (what was really tested):** the branch `feat/licence-notice`, served by `serve.js` on this computer, in headless Google Chrome.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider: 72 addresses; AJAX spider: 2 597) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 31 places), accepted as in M0 |
| `npm run smoke` | all well, no console error and nothing refused by the policy |
| Settings in the demonstration | the two links; a click on the licence opens another tab; `LICENSE.txt` is answered as text through the service worker |

No active scan was run: the server only serves static files. The probe of the links was a script of its own, not kept in the project.

**Not tested:** the published site (nothing was pushed), so the licence as GitHub Pages serves it; the page opened from the disk, where the link is `LICENSE` (tried only in the tests).
