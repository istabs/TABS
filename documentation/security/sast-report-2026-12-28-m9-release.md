# SAST report, 2026-12-28, M9 row 7: documents and release 1.2.0

**Scope:** the branch `docs/m9-release` over `main` after the fixes of the audit: documents, acceptance tests and the version number. No code of the application changed but the version (`app/js/version.js`) and the fingerprint (`sw.js`, `app/js/build.js`).

| Tool | Result |
|---|---|
| `npm test` (829 tests) | pass |
| semgrep 1.190.0 (`--metrics=off`), `p/javascript`, `p/security-audit`, `p/owasp-top-ten`, `p/secrets`, over 70 files | 0 findings, no error reported |
| `strictdoc export` | exit 0, no warning; no requirement added or changed |

**Not run:** gitleaks and trufflehog (not installed); no separate reviewer compared the documents with the behaviour of the application.
