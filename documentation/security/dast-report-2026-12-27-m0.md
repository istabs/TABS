# DAST report, 2026-12-27, M0 skeleton

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8785` on this computer, the start page only: no folder was opened.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational ([ Information Disclosure - Suspicious Comments ](https://www.zaproxy.org/docs/alerts/10027/)) |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files; STO-0009) | passes |
| Headless Chrome load | no console error or policy refusal |

The informational alert is accepted, as in ContractMgr2. No active scan was run: the server only serves static files.
