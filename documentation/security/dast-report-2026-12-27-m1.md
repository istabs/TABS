# DAST report, 2026-12-27, M1 format, model and repository

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8786` on this computer.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 29 places) |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files; STO-0009) | passes |
| Headless Chrome: the start page, the demonstration, Problems, and a folder in the browser's own file system | no console error or policy refusal; a change made elsewhere was a conflict, a file with an error was not written |

The informational alert is accepted, as in M0. No active scan was run: the server only serves static files. A folder chosen by hand was not tested here: it needs a click (WEB-STO-001, WEB-STO-005).
