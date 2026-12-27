# SAST report, 2026-12-27, Gate C: restricted folders

**Scope:** `app/js/workspace.js`, `app/js/model.js`, `app/js/services/` (`common`, `tasks`, `lists`, `people`, `alerts`, `settings`), `app/js/domain/tasks/quick-add.js`, and the one line of `app/js/toml-io.js` that marks an empty file, on the branch `fix/gate-c-folders` over rows 1 and 2 of M9. The page still opens one folder, so nothing here can be reached by a person yet.

| Tool | Result |
|---|---|
| `npm test` (730 tests, 21 of them new: `tests/gate-c.test.js` and `tests/folders-random.test.js`) | pass |
| Review by a separate agent, given the code and no conclusions; each finding proved by a script that runs the real modules | 16 findings; the table below |
| Random sessions over a base and two restricted folders, with failures of the storage and changes made elsewhere | 3 600 sessions, 272 000 actions: no leak, no task lost, the model as a new reading gives it. The same sessions fail on the code of row 2 |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on those files | 0 findings |
| The protections of these files removed one at a time, in a copy (135 changes: 84 of rows 1 and 2, 51 of this gate) | each makes a test fail. One check of row 1 no longer did anything, as the gate now does it, and was removed |
| `strictdoc export` | no error |

**The reviewer's findings**

| # | Severity | Finding | Done |
|---|---|---|---|
| 1 | high | "Remove the other copy" removed the last copy that could be reached, while the folder of the task itself could not be read | Found by both readings. Fixed (STO-0050) |
| 2 | high, from row 3 on | A move made through the object the page forces saves with left the workspace with the old model; the next change wrote the restricted task in the base | Fixed (STO-0048) |
| 3 | medium | A save cut at the new folder left an empty file that was "the task", and hid the whole one everywhere | Fixed: an empty file is the task of nobody (STO-0050) |
| 4 | medium | Which of two restricted copies was shown followed the order the folders were attached in; two devices each removed "the other" | Fixed: by what the folders hold (STO-0050) |
| 5 | medium | A folder the application itself left with no file became unavailable | Fixed (STO-0049) |
| 6 | medium | The calendar file kept in the base still has a task after it moved to a restricted folder, until it is saved again | The question of the move now says so. Saving it again by itself is left to row 4, which is about the calendars |
| 7 | medium | A move said to be done when the folder it left had gone away | Fixed (TSK-0013) |
| 8 | medium | One folder attached twice: removing "the copy", or moving, removed the only file | Found by both readings. Fixed (STO-0052) |
| 9 | medium | Both files gone in a move to a folder with no other file: not written again, and said to be in both | Found by both readings. Fixed |
| 10 | low | Quick add put `^Work` in the base while the other "Work" could not be known | Fixed, also when only the file of lists is not understood (TSK-0014) |
| 11 | low | A task of the base is deleted while a folder that can't be read may link to it | Kept: a link to a task that is gone is a warning, as for a file not understood ([Gate C Review](../Gate%20C%20Review.md)) |
| 12 | low | Positions in the base hint at tasks that are not seen | Kept, as a limit to state in the manual |
| 13 | low | The gate let through what no service asks: a task with another `folder`, people in a restricted folder, a list not known, a `folder` that is no text | Found by both readings. Fixed (SEC-0008) |
| 14 | low | A link to a task not found left a restricted folder with its task | Found by both readings. Fixed (LNK-0005) |
| 15 | low | A conflict found when the old file is removed was told as a failed write, with "or overwrite it" | Fixed |
| 16 | low | `move_to_folder` without a folder took the task out of its list | Fixed |

Not proved by the reviewer, and looked at: two folder names that only look the same (fixed: they are one name); `People.toml` in other capitals in a restricted folder (it is not read as people, so it gives none); `seen('lists', key)` for a folder that was detached (for the pages of row 5); the base open for reading only with a restricted folder that can be written (for the shell of row 3).

**Checked, by requirement**

- SEC-0008: besides the random sessions, each refusal of the gate has a test that calls the workspace directly, as a wrong service would.
- STO-0050, STO-0052: a copy is removed only after the task itself was read; the same folder twice was also tried in Chrome ([DAST report](dast-report-2026-12-27-gate-c.md)).
- TSK-0013: the move was cut at every operation again, and a folder that goes away, a change made elsewhere and both files gone each have a test.

**Open**

- Finding 6 until row 4: a calendar file is saved again only when a person asks.
- A copy that differs from the task shown, after a move with other changes stopped half-way, is removed by hand. The owner is asked whether row 5 should offer it.

**Not run:** gitleaks and trufflehog.
