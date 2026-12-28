# SAST report, 2026-12-28, M9 row 5: pages with restricted folders

**Scope:** the pages (`app/js/ui/pages/`), `ui/forms.js`, `services/tasks.js` (`compare_copy`, `remove_copy`), `domain/tasks/filters.js`, `repo.js` and `workspace.js` (`seen`), `main.js` and `tools/smoke.js`, on the branch `feat/m9-pages`.

| Tool | Result |
|---|---|
| `npm test` (797 tests, 17 of them new) | pass |
| Random sessions over three folders (`tests/folders-random.test.js`, 3 new seeds, 300 sessions each) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on 17 files | 0 findings |
| The protections of this row removed one at a time, in a copy (41 changes) | each makes a test fail. One line that did nothing was found this way and removed |
| The same for the services, workspace and model of rows 1, 2 and Gate C (51 changes) | each makes a test fail |
| `strictdoc export` | no error |

**A defect of row 3, fixed here.** `Workspace.seen` could not read from the files a view was drawn from, so ticking a task, or dragging one on the board or calendar, failed with an error while a restricted folder was attached. It wrote nothing. A test now fails without the fix.

**Read by hand**

| Question | Answer |
|---|---|
| Can a folder's name, or the values of a copy, become markup? | No: all pass through `html`, also in the `<optgroup>` label, the badge, the problems table and the button's attributes. Tested with a hostile folder name on every page |
| Can a copy that differs be removed without the person having seen it? | Only with the *print* of both records as they are at that moment, after they are read again. If either changed, nothing is removed. The print is sent back by the button of the page, so whoever can run code in the page could make one, but that code could also write the files |
| Does a page offer a change the folder refuses? | The controls follow `canEdit` (tick, card, chip, edit and delete). A service refuses anyway |
| Does a new task, or a list, go to a folder other than the one shown? | The form says the folder and sends it; quick add says where it was kept. Tested |

**Open**

- The values of the two copies are shown in the Problems page, cut at 300 characters, so a long note that differs only after that looks the same. The title of the column says which is kept.
- The pages that name a restricted task or list show its folder only if it is attached; a link to a task of a folder that is not attached still shows as not found.

**Not run:** gitleaks and trufflehog. There was no separate reviewer for this row; the audit of row 6 covers it.
