# SAST report, 2026-12-27, Gate B: the write side

**Scope:** `app/js/services/*.js`, `app/js/repo.js`, `app/js/storage.js`, the writer of `app/js/toml-io.js`, and the pure functions the services save the result of (`recurrence.js`, `board.js`, `calendar.js`, `quick-add.js`).

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy; every script parses) | pass |
| `npm test` | 437 pass |
| Review by a separate agent, given the code and no conclusions; each finding proved by a script that runs the real modules | 11 findings; the table below |
| Each new check switched off in turn, in a copy (44 changes) | each makes a test fail |
| `strictdoc export` | no error |
| semgrep | not run: not installed on this machine |

**The reviewer's findings**

| # | Severity | Finding | Done |
|---|---|---|---|
| | high | "Overwrite" on `people.toml`, `tasks/tasks.toml` or `settings.toml` dropped the records added elsewhere and took back a contract number of ContractMgr2 | Found by both readings. Fixed: STO-0044 |
| | high | "Overwrite" over a file this version can't read; `People.toml` in other capitals | Known from Gate A. Fixed: STO-0043, STO-0042 |
| 1 | high | A form was saved over a change made elsewhere, without a question, when another action had read the folder again while the form was open | Fixed: the form gives back the text it was drawn from (STO-0045) |
| 2 | medium | A field sent as `undefined`, or a checklist that is not a list, emptied the field; an empty status reopened a task | Fixed (TSK-0010) |
| 3 | medium | Two tabs in the same instant: a delete and a save that links to the record deleted both succeed | Kept: a warning names the task; no lock reaches a second computer ([Gate B Review](../Gate%20B%20Review.md)) |
| 4 | medium | The roles could be left with an administrator who is no person of the folder: nobody could change them again | Fixed (STO-0032) |
| 5 | low | Refusals that said a record "no longer exists" when its file was not understood, and "another change was saved" when the folder had been read again | Fixed |
| 6 | low | A new task could be written under `Tasks/` when that folder appeared after the last reading, and not be read again | Fixed (STO-0042) |
| 7 | low | A move on the board that failed half-way changed the order of tasks nobody moved | Fixed (STO-0020) |
| 8 | low | Reopening left the completion it took back when completions were not in the order of the clock | Fixed (REC-0002) |
| 9 | low | A role that is not a text passed the check of the role | Fixed (STO-0007) |
| 10 | low | What the page gives back for an undo is written without its links being checked | Kept: it is written to that task only, and only what the reader takes whole. The comment that said more was corrected |
| 11 | low | A task dropped on itself in another column; a stored tag too long; a stored empty checklist line; a value that can't be compared | Fixed. Kept: tags and links given as one text can't hold a comma or a space |

Found sound by the reviewer: the writer and the reader on 40 000 generated tasks; 200 000 moves on the board; 60 000 repetitions; 18 000 calls of the services with hostile fields and ids (nothing written when refused, no path outside the folder, no change to `Object.prototype`); 326 calls by who may not.

**Not looked at by the reviewer:** the folder access of a real browser (it is in the [DAST report](dast-report-2026-12-27-gate-b.md)), the pages, alerts and the service worker, ContractMgr2's own writer on the same folder.

**Open:** the two-tabs case of finding 3. Roles still only decide what the pages show: whoever can write the folder can write every file.
