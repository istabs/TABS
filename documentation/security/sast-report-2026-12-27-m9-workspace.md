# SAST report, 2026-12-27, M9 row 1: several folders as one

**Scope:** `app/js/workspace.js` (new) and `app/js/model.js`, on the branch `feat/m9-workspace` over version 1.1.1. No page uses the workspace yet, so nothing here can be reached by a person.

| Tool | Result |
|---|---|
| `npm test` (681 tests, 25 of them new) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on the two files | 0 findings |
| 38 protections of the two files removed one at a time | 35 made a test fail at first. A test was written for each of the other three, and removed again they make one fail too |
| `strictdoc export` | no error |

**Checked, by requirement**

- SEC-0008: a list of another folder, a link to another restricted folder, a new task of an unknown list and a calendar of no folder are refused before the first write, also when only the second of several changes is wrong. The file of lists as `services/lists.js` writes it today, with every list of the model, is among the cases.
- STO-0049: a folder gone, refused by the browser, emptied, or gone in the middle of a save leaves the base open, and nothing is written in it.
- STO-0050: the copy of a task in the base never takes the place of the restricted one, even when that one can't be read, and can't be written as if it were the task.
- STO-0051: a folder with `settings.toml` or `people.toml`, also one not understood, is not joined, so it can't give roles or people.
- The name of a folder is untrusted: put on one line, without marks that turn a text around, at most 60 characters. It is not escaped here: pages escape what they show (SEC-0004), to be tested in row 5.
- Tasks named `constructor` and `valueof` are tasks as the others.

**Open, for Gate C**

- While a restricted folder is unavailable, the copy a stopped move left in the base is shown and can be changed.
- The gate looks at lists and links. A title, notes or a tag typed in a task of the base is the person's own text and is not looked at.

**Not run:** a review by a separate reviewer (Gate C); gitleaks and trufflehog.
