# SAST report, 2026-12-29, M11 row 1: the format of the journals

**Scope:** `app/js/domain/tasks/journal.js` (new), `app/js/toml-io.js`, `app/js/repo.js`, `app/js/model.js`, `app/js/workspace.js`, `app/js/domain/tasks/demo-dates.js`, `tools/gen-example.js`, on the branch `feat/journal-format` (TSK-0016, TSK-0017, TSK-0018). No page shows a journal yet, and no service writes one.

| Tool | Result |
|---|---|
| `npm test` (903 tests, 33 of them new) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on those 7 files | 0 findings |
| The conditions of this row removed or changed one at a time, in a copy (38 changes) | each makes a test fail. The first run left 3 that did not; their cases were added |
| `strictdoc export` | no error |

**Read by hand**

| Question | Answer |
|---|---|
| Can a line of a change be lost without a word? | Not while the application is open: what can't be written stays in `repo.unnoted` with the reason. **Closing the page loses it**, and no page says so yet (row 3) |
| Can a journal say what was not saved? | No: it is written after its task, and compared with the task as the folder had it, also after "Overwrite". Tested |
| Can a journal keep a task from being saved? | No: not understood, in use, too large, a full disk, a defect in the comparison. Tested. A folder that never answers holds the save, as any write does |
| Can what others added be written over? | Not by two tabs, which share a lock (tested). Two computers that write one journal within the same instant can lose a line, as with any file of the folder |
| Does hostile text in a journal become TOML of its own, or another field? | No: the writer quotes it as every text; tested with quotes, line breaks, merge marks and tables |
| Can the name of a restricted list reach a journal kept elsewhere? | `namesOf` leaves it out. Tested. The guard of the workspace and what goes along in a move are row 2 |
| Can a hostile folder make opening slow with journals? | Their names are listed and nothing is read: 5 000 are tested. One is read only when asked for, at most 5 MB |

**Not run:** gitleaks and trufflehog. There was no separate reviewer: Gate D, after row 2, is that review.
