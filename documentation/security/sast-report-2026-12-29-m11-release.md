# SAST report, 2026-12-29, M11 row 4: documents and release 1.5.0

**Scope:** `docs/m11-release` (documents and acceptance tests) and `chore/bump-1.5.0` over `main` after row 3. No code of the application changed but the version (`app/js/version.js`) and the fingerprint (`sw.js`, `app/js/build.js`).

| Tool | Result |
|---|---|
| `npm test` (973 tests) | pass |
| semgrep 1.190.0 (`--metrics=off`), `p/javascript`, `p/security-audit`, `p/owasp-top-ten`, `p/secrets`, 154 rules over 75 files of the application and tools | 0 findings; `tests/` is left out by semgrep's default ignore list |
| `strictdoc export` | exit 0, no warning; no requirement added or changed |

**Checked by hand:** the code of version 1.4.0 (commit 3b5c062) was run on a copy in memory of the example, which has a journal: it wrote a task, did not touch the journal, and listed `tasks/journal` once among its problems, as [Installation](../Installation.md) says.

**Not run:** gitleaks and trufflehog (not installed); no separate reviewer compared the documents with the behaviour of the application.
