# SAST report, 2026-12-29, Gate D: review of the journals of the tasks

**Scope:** rows 1 and 2 of M11 as merged in `main` (`512629d..4e24750`), and what the gate changed on the branch `fix/gate-d-journal`: `app/js/repo.js`, `app/js/workspace.js`, `app/js/services/journal.js`, `app/js/domain/tasks/journal.js` (TSK-0016, TSK-0017, TSK-0018 and TSK-0020 amended). What was decided and kept is in [the review](../Gate%20D%20Review.md). No page shows a journal yet.

| Tool | Result |
|---|---|
| `npm test` (952 tests; 18 of them new, in `tests/gate-d.test.js`) | pass. Run twice while the scanner, its browser and the random sessions were running beside it, one test failed in each run, a different one, both of those that wait some milliseconds for a clock (`tests/pwa.test.js`, `tests/journal-services.test.js`); alone, and eight times more beside other work, both passed |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`) on `repo.js`, `workspace.js`, `services/journal.js`, `services/tasks.js`, `domain/tasks/journal.js`, `toml-io.js`, `model.js` | 0 findings |
| The conditions the fixes added, changed or removed one at a time (36 changes) | each makes a test fail. One run left 3 that did not; their cases were added |
| Random sessions of the project over three folders (`tests/folders-random.test.js`), new seeds: 2 400 before the fixes, 4 200 between them, 1 800 on the final code | no failure |
| The reviewer's random sessions, two tabs on the same three folders with a shared lock: 4 000 before the fixes, then 1 200 after each of three stages of them (100 steps each) | Before: the losses of findings 4 and 5 below, and nothing else. After the first form of the fix of finding 5: lines noted twice, and writes missed, as said under it. On the final code, counting a line that comes with a later reading as noted: no false line and none twice; 17 times lines that waited were dropped (15 for a task another tab took out of a restricted folder, 2 for one taken into a folder that could not be read just then) and 23 writes that failed after they were done were not noted (the folder was not read again before the session ended, or the task was changed elsewhere first). All of these were kept, and are said in the review |
| `strictdoc export` | no error |

**The separate reviewer** was given the code and the design, and no conclusions. Each finding came with a script that runs the real modules; each was run again here, before and after its fix.

| # | Finding of the reviewer | What was done |
|---|---|---|
| 1 | A journal that can't be written, or removed, makes a whole restricted folder read only for the saves of its tasks | Fixed: a journal says nothing of its folder |
| 2 | Moving a task out of a restricted folder that stopped answering never returns | Fixed: `ws.journal` refuses at once a folder that can't be read |
| 3 | A `tasks/journal` that can't be listed fails every reading of the data folder | Fixed: a problem of the folder, as when it is a file |
| 4 | Lines that wait are dropped without a word when another tab moves the task to another folder | Fixed out of the base, where the journal always goes along. Kept out of a restricted folder: whether the journal went was another person's answer |
| 5 | A task whose write was done and then failed is never noted | Fixed: read back at once, or looked at once by the next reading that can or by the next save of that task. **The first form of this fix was wrong twice**, which the reviewer's sessions showed when they were run again: a change saved again before any reading was noted twice, and a reading that keeps a file as it was read before took the write for not done. Both mended from failing tests. A **move** whose write into the new folder failed after it was done still leaves two copies of the task and no line, which is reported and was kept (Gate C) |
| 6 | Lines say that nobody made a change while `people.toml` can't be read | Fixed: who the page said acts, without the reference |
| 7 | A line tried again that equals one the journal has, in the same second, is dropped | Kept, and said in the review: it needs three equal changes in one second and a failed write |
| 8 | The reason of a change that could not be told is lost when older lines are written by that save | Fixed |
| 9 | Completing a repeating task takes time in proportion to the square of its completions | Fixed |

Found by the reading here, and fixed: a journal with nothing in it kept its task in a restricted folder; lines that waited were written for a task that was no longer there.

**Read by hand**

| Question | Answer |
|---|---|
| Can the journal of a restricted folder reach another folder unasked, after the fixes? | No. Lines that follow a task go only from the base to a restricted folder, which whoever has it also has the base. Those of a task that left a restricted folder are dropped, not written where the task now is |
| Does the line of a write that "failed" say what did not happen? | No: it is noted only when the folder holds the file exactly as it was to be written. Read otherwise, or not read, nothing is noted |
| Can a person be named who did not act? | The name is that of who the page says acts, as before; it is taken without the people only when it is an id and `people.toml` could not be read. The roles are no access control: whoever can write the folder can edit the file |
| Does a journal still hold anything back? | A move, when the journal of the task can't be read or understood, here or where it goes: nobody could say what would be lost or shown. Nothing else |
| Hostile files | The reviewer's cases are in the review. Nothing of a journal is put into the page yet |

**Not run:** gitleaks and trufflehog. The dynamic checks are in [the DAST report](dast-report-2026-12-29-gate-d.md).
