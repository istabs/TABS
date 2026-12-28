# SAST report, 2026-12-28, M9 row 6: audit of the restricted folders

**Scope:** the application at version 1.1.1 with rows 1 to 5 of M9 merged (commit `dacf2fa`): `index.html`, `sw.js`, `serve.js`, everything under `app/` and `tools/`, the tests as guards, and the commits of M9. Nothing in the application was changed; what was found is in [M9 Audit](../M9%20Audit.md), by number.

| Tool | Result |
|---|---|
| `npm test` (797 tests, among them `tests/sast.test.js`, `tests/docs.test.js`, `tests/uat.test.js`) | pass |
| semgrep 1.190.0 (in a virtual environment outside the project, `--metrics=off`), rule sets `p/javascript`, `p/security-audit`, `p/owasp-top-ten`, `p/secrets`: 154 rules over 70 files (`app/`, `tools/`, `sw.js`, `serve.js`, `index.html`) | 0 findings. **7 rules did not finish** on a file (time limit): rules for Express servers on `app/js/main.js` (3), `app/js/services/tasks.js` (2), `app/js/toml-io.js` and `app/js/ui/pages/task-form.js`. None of them is about a page without a server, and the files were read by the reviewers |
| Review by three separate agents, given the code of rows 3 to 5 and no conclusions (the shell and the workspace; alerts, the worker and the calendars; the pages and the services) | 33 findings after the auditor ran each again: 1 high, 2 medium, 18 low, 12 notes (of the notes, six were run again) |
| Generated cases by the reviewers (sends of forms, random sessions of the pages, of the shell and of alerts in one and two tabs, calendars, hostile folders and workspaces) | the defects found are among findings 1 to 21; everything else held. The counts are in [M9 Audit](../M9%20Audit.md), "How it was done" |
| The 269 changes of code made one at a time during rows 1 to 5, run again on the final code, all tests on each | 266 make a test fail; 2 name lines that no longer exist; 1 changes nothing that can be seen (`catch (e) { return; }` in `app/js/alerts.js`) |
| StrictDoc, `strictdoc export . --output-dir <outside the project>` | exit 0, no warning. Each requirement of M9 (STO-0048 to STO-0055, TSK-0013, TSK-0014, LST-0004, LNK-0005, PPL-0003, ALR-0013 to ALR-0015, UI-0037 to UI-0039, SEC-0008) has code and a test |
| Requirements and acceptance tests against the commit before M9 | no UID and no id removed or renumbered |
| Secrets and real data in the 5 116 lines M9 added (89 files, 16 commits), searched by pattern: keys and tokens of the usual services, private keys, `password`, `secret` and `api key` with a value, e-mail addresses, paths of a computer | none: no match of any pattern |

**What the review found, in short** (the detail is in the audit):

- *Restricted text into the base:* the task form and the form of a list, drawn again after a refusal, send the base while saying the restricted folder (1); a tab opened before a folder was attached writes a quick add in the base (2 b).
- *Restricted text kept on the device:* a second tab puts a detached folder's titles back for the worker (2 a); a detach while the browser's storage can't be written (15).
- *Deciding on what is not shown:* the copy removed after values cut at 300 characters (3), or with a line the reader refused (4).
- *No injection:* nothing from a restricted folder (its name, lists, titles, notes, the fields of a copy) reaches the page as markup; every new text goes through the `html` template.

**Not run:** gitleaks and trufflehog (not installed); two rule sets of the M8 audit, `p/github-actions` (no workflow changed in M9) and `p/xss` (the pages were tried with a hostile folder in Chrome instead; see the DAST report); a dependency scan (there are no dependencies, and `vendor/` did not change in M9).
