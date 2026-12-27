# DAST report, 2026-12-27, Gate A, review of the data format

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8787` on this computer, with the fixes of the gate in place.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 28 places) |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files; STO-0009) | passes |
| Headless Chrome, a folder in the browser's own file system holding hostile and broken files | no console error or policy refusal; text such as `<img onerror>` added no element; a change made elsewhere was a conflict; a file with an error was not written |
| The same, with a file in Latin-1, one with Windows line endings and one with 5 000 unknown keys | the first reported and not read; the second read as written; the third gave 101 lines |

The informational alert is accepted, as in M0. No active scan was run: the server only serves static files. A folder chosen by hand was not tested here: it needs a click (WEB-STO-001, WEB-STO-005, WEB-STO-008).
