# DAST report, 2026-12-27, M2 first row: dates, alert plan, calendar file

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8788` on this computer.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 32 places) |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files; STO-0009) | passes |
| Headless Chrome: the start page, the demonstration, Problems, and the new modules called from the page on the example and on 5 000 tasks | no console error or policy refusal; the alerts planned in 0.2 s, the calendar made in 0.6 s |

The informational alert is accepted, as in M0. No active scan was run: the server only serves static files. No page uses the new modules yet, and no calendar file was imported into a calendar program: both come with M6.
