# SAST report, 2026-12-27, M8: security review and audit

**Scope:** the whole application at version 0.3.0 (commit `3761954`): `index.html`, `sw.js`, `serve.js`, `manifest.webmanifest`, everything under `app/`, `tools/`, `vendor/` and `.github/`, the tests as guards, and the 33 commits of the public history. Nothing in the application was changed; what was found is in [M8 Audit](../M8%20Audit.md), by number.

| Tool | Result |
|---|---|
| `npm test` (599 tests, among them `tests/sast.test.js`, `tests/shell.test.js`, `tests/serve.test.js`, `tests/pwa.test.js`) | pass |
| semgrep 1.190.0, **run for the first time** (in a virtual environment outside the project, `--metrics=off`), rule sets `p/javascript`, `p/security-audit`, `p/xss`, `p/owasp-top-ten`, `p/secrets`, `p/github-actions`: 156 rules over the 73 files of `app/`, `tools/`, `.github/`, `sw.js`, `serve.js`, `index.html` (the library and the tests left out) | 6 findings, all one rule: the actions of `.github/workflows/pages.yml` are named by a tag, not by a commit (finding 15). Nothing in the application's code |
| Review by four separate agents, given the code and no conclusions (the review every earlier report left to this audit) | 45 findings after the auditor ran or read each again: 3 high, 12 medium, 21 low, 9 notes |
| Generated cases by the reviewers, about 250 000 (round trips, mutated files, random services with each role, the board, repetition, changes of clock, the calendar file) | the defects found are findings 1, 24, 25, 26, 27 and 28; everything else held |
| 43 security controls removed one at a time in a copy, all tests run on each | 41 make a test fail. The two that do not are in the role lookup of "Who am I?" (finding 33) |
| 9 changed copies that weaken a static guard (the policy in a comment, at the end of the page, with a directive twice; a script outside `app/js`; the library changed; the worker; the patterns stepped around; the workflow opened; the server serving more) | no test fails on any of them (findings 14, 15 and 32) |
| `strictdoc export` (0.30.4) | no error; but it reads no file of `tests/` or `tools/`, so it shows no test for any requirement (finding 13) |
| A script over the 121 requirements and every `@relation` | no unknown UID; 4 requirements with no test (PWA-0001, UI-0006, UI-0007, UI-0027), 1 with no code (LNK-0004) |
| Search of all 33 commits for keys, tokens, passwords, connection strings, e-mail and network addresses, long opaque texts and local paths | no secret. Local paths in two files (finding 34) |

**Checked, by requirement**

- SEC-0001 (the policy and the server's headers): the policy as written is sound (`default-src 'none'`, no `unsafe` source for scripts, no object, base or form target). The tests that hold it read its text, not what a browser enforces (finding 14). The published site has none of the server's headers (finding 17).
- SEC-0003, SEC-0004 (markup only through `ui/html.js`): no sink outside it in the application's scripts, except one assignment of `location.href` (finding 16). The scan does not reach scripts outside `app/js` and can be stepped around inside one (finding 14).
- SEC-0005 (remembered folders and the address): holds for local ports; not for the published site, which shares its address with two other applications (finding 4). The User Manual lacks the sentence the requirement asks for.
- SEC-0006 (the worker): it loads only fixed scripts and keeps only what the requirement lists. It opens an address taken from a notification without checking it (finding 18), and no check covers what is added to it (finding 14).
- STO-0007, STO-0031 (roles): every service refuses a role that is too low; two guards of the lookup have no test (finding 33).
- STO-0015, SYN-0002 (what is written is read back): not for a text of one line with U+2028 or U+2029 before a mark (finding 1). The sentence of the M7 report, "What TABS writes itself can't contain a mark", is withdrawn.
- STO-0009 (what the server serves): holds under 46 raw requests; its test would not notice more being served (finding 32).
- STO-0002 (the library pinned): equal to ContractMgr2's copy, no request, `eval` or `Function` in it; pinned by its first line only (finding 14).

**Corrections to earlier reports.** M7: "What TABS writes itself can't contain a mark" (finding 1). M6: "the worker opens only addresses under its own scope" holds for the notifications the application makes, not for any notification on its registration (finding 18). Every report: "`strictdoc export`: no error" did not mean that the export showed the tests (finding 13).

**Not run:** gitleaks and trufflehog (not installed; the search of the history was made with `git grep` over every commit). No comparison of `vendor/smol-toml` with its upstream release. ESLint (the project has none). The reviewers used no browser and no network; what needed one is in [the DAST report](dast-report-2026-12-27-m8-audit.md).
