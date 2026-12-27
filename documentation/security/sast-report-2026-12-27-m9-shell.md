# SAST report, 2026-12-27, M9 row 3: restricted folders in the shell

**Scope:** `app/js/main.js`, `workspace.js` (the reasons it gives), `alerts.js` (`use`), `storage.js`, `ui/folders.js`, `ui/who.js`, `ui/errors.js`, `ui/pages/settings.js`, `ui/pages/task-form.js`, `tools/gen-example.js` and `tools/smoke.js`, on the branch `feat/m9-shell`. From this row on a person can attach a restricted folder.

| Tool | Result |
|---|---|
| `npm test` (763 tests, 33 of them new) | pass |
| Random sessions over three folders (`tests/folders-random.test.js`, 3 seeds, 300 sessions each) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on those 11 files | 0 findings |
| The protections of this row removed one at a time, in a copy (46 changes) | each makes a test fail. Two lines that did nothing were found this way and removed |
| `strictdoc export` | no error |

**Read by hand**

| Question | Answer |
|---|---|
| Can something offered or typed before a folder is detached write its task in the base? | It could: with the last folder detached the repository is again that of one folder, which has no gate between folders. `use()` forgets every offer and what was typed (SEC-0008, STO-0053); tested |
| Does the base say that a restricted folder exists? | No. What is attached is only in IndexedDB; a test attaches a folder and finds nothing written in the base |
| Does the name of a folder reach the page as markup? | No: it passes `labelFor` (one line, without marks that turn the text around) and `html`. Tested with a hostile name in the messages and in Settings |
| Can a folder be attached that would be taken for another? | The base, one already attached, a data folder of its own and a copy are refused. Two tabs that attach the same folder at the same moment are not told apart; the workspace protects its files (STO-0052) |
| Can a page skip the question of a move? | Only by giving `move` itself: the refusal is in the service, and the shell asks |

**Open**

- The titles of coming reminders of a restricted folder are kept on this device for the worker, as those of the base are. That detaching removes them at once is to be checked in row 4.
- What was dismissed or put off for a folder that is unavailable is forgotten until row 4.
- The pages do not show yet which folder a list is of (row 5): only the question of a move says it.

**Not run:** gitleaks and trufflehog. There was no separate reviewer for this row; the audit of row 6 covers it.
