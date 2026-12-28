# SAST report, 2026-12-28, M10 row 3: the public repository and the licence

**Scope:** `.gitignore`, the example and the tracked files (branch `chore/public-repository`); `serve.js`, `app/js/ui/pages/settings.js` and `.github/workflows/pages.yml` (branch `feat/licence-notice`). Findings 34 and 35 of the [M8 Audit](../M8%20Audit.md), as the owner decided.

| Tool | Result |
|---|---|
| `npm test` (870 tests, 4 of them new) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on `serve.js` and `settings.js` | 0 findings |
| `strictdoc export` | no error |
| Search of the tracked files for a path of a person's computer (also a test) | none |

**Read by hand**

| Question | Answer |
|---|---|
| Does the new address of the server reach any other file? | No: one fixed name maps to `LICENSE`; a link there is still not followed. Names of the language (`constructor`, `__proto__`) and other spellings are refused. Tested |
| Can the workflow publish more than before? | Only `LICENSE`. The test compares every line that writes into the published folder |
| Can the new links reach the page that opens them? | No: `rel="noopener noreferrer"`; the addresses are fixed, not from the folder |

**Open**

- The history still has the workspace file, the paths and the name of the example's supplier: it was not rewritten, as decided.

**Not run:** gitleaks and trufflehog. There was no separate reviewer for this row.
