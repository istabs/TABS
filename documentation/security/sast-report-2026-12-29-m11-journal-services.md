# SAST report, 2026-12-29, M11 row 2: the journal in the services and between folders

**Scope:** `app/js/services/journal.js` (new), `app/js/services/tasks.js`, `app/js/services/common.js`, `app/js/repo.js`, `app/js/workspace.js`, `app/js/domain/tasks/journal.js`, `app/js/main.js`, `app/js/ui/errors.js`, `app/js/ui/pages/task-form.js`, `app/js/ui/pages/shell-pages.js`, `sw.js`, on the branch `feat/journal-services` (TSK-0019 and TSK-0020 new; TSK-0012, TSK-0013, STO-0050, SEC-0008 amended). No page shows a journal yet; every action on a task now writes one.

| Tool | Result |
|---|---|
| `npm test` (933 tests, 30 of them new) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on those 11 files | 0 findings |
| The conditions of this row removed or changed one at a time, in a copy (62 changes) | each makes a test fail. The first run left 15 that did not; their cases were added |
| Random sessions over three folders (`tests/folders-random.test.js`), now with journals and entries: 3 300 (the last 1 200 on the final code), and 300 with folders that answer late | no text of a restricted folder's journal in another folder unless "with" was chosen, no written entry lost unless it was not |
| `strictdoc export` | no error |

**Read by hand**

| Question | Answer |
|---|---|
| Can the journal of a restricted folder reach another folder unasked? | No. The service asks, and the workspace refuses by itself when it was not said. Tested with every operation of a move failing, before and after its work |
| "Without the journal": can what the save changed say something of the restricted folder? | No: the workspace keeps only the line `folder` and empties its values, whatever it is given. Tested with a note that lies |
| "With the journal": what is shown? | All of it, names of lists of that folder and ids of its tasks included. The question says that who can open the task can read all of it |
| Can a line or an entry be lost? | Only by a choice (without, delete), or with lines that still wait when the page is closed or the folder detached: **no page says so yet** (row 3) |
| Defect found and mended | A write that fails after it was done made the lines that were tried again appear twice (in row 1 too, not published) |
| Can somebody change an entry of another? | Not in the application, but for administrators. The roles are no access control: whoever can write the folder can edit the file |
| Is an administrator's correction told? | That it was corrected and when, **not by whom**. For the owner to decide before 1.5.0 |
| What stays after a move? | The versions that the synchronisation service or a git clone keep, as with the task's file; the question says so |

**Not run:** gitleaks and trufflehog. There was no separate reviewer: Gate D, next, is that review.
