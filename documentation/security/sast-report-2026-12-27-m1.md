# SAST report, 2026-12-27, M1 format, model and repository

**Scope:** `app/js/toml-io.js`, `model.js`, `repo.js`, `domain/names.js`, `domain/case-data.js`, `main.js`, `tools/gen-example.js`. From this version the application reads files that other people and programs write.

| Tool | Result |
|---|---|
| `tests/sast.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; every script parses) | passes |
| `tests/shell.test.js` (exact Content-Security-Policy, no inline script) | passes |
| Tests of hostile input in `tests/toml-io.test.js`, `model.test.js`, `repo.test.js` | pass |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in M1; due at Gate A |

**Checked by those tests**

- STO-0014: broken, empty, oversized and unknown-schema files are reported and never written; keys named `__proto__` or `constructor` are unknown keys and reach no prototype.
- STO-0026: a value that would write TOML of its own (a date holding a new table, for instance) is refused before anything is written.
- STO-0001, STO-0012: a path is built only from an id of lower-case letters, digits and hyphens.
- LNK-0001: a link is kept as text and is accepted only as `kind:id`; `javascript:alert(1)` is not one.
- SEC-0004: text of a file shown in Problems is escaped; in Chrome a task holding `<img onerror>` and `<script>` added no element.
- Size: 100 000 tags in a task and 10 000 tasks are read in time that grows with their number.

**Open:** nothing known. Roles are not enforced yet: the services that check them arrive in M3.
