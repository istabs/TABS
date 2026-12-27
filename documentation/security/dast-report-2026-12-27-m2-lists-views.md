# DAST report, 2026-12-27, M2 second row: quick add, filters, board, calendar, links

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8789` on this computer.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 32 places) |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files; STO-0009) | passes |
| Headless Chrome: the demonstration, and the new modules called from the page on the example and on 5 000 tasks | no console error or policy refusal; 5 000 tasks searched, sorted and grouped in under 0.1 s |

The informational alert is accepted, as in M0. No active scan was run: the server only serves static files. No page uses the new modules yet (M4, M5).
