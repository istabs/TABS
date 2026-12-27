# SAST report, 2026-12-27, M0 skeleton

**Scope:** `app/`, `sw.js`, `serve.js`, `index.html`, `tools/`.

| Tool | Result |
|---|---|
| `tests/sast.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; every script parses) | passes |
| `tests/shell.test.js` (exact Content-Security-Policy, no inline script) | passes |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in M0; due at Gate A and M8 |

**Checked:** SEC-0001, SEC-0003, SEC-0004, STO-0009. The code is copied from ContractMgr2, which was reviewed there; the new code (`main.js`, `tools/gen-icons.js`) writes markup only through `html.put`.

**Open:** nothing known. Nothing of a data folder is read yet.
