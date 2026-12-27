# Gate A Review: the data format

The review of the files of the data folder, made on 2026-12-27 after milestone M1 and before anything is built on the format. It records what was changed, what was looked at and kept, and what later milestones must decide. The format itself is in [Data Format](Data%20Format.md).

**How it was done.** Each field was checked against what milestones M2 to M8 need from it (repetition, alerts, board, calendar file, the seam with ContractMgr2). The writer and the reader were run against each other on 60 000 generated tasks. Two people's changes to one task were merged with git. A folder of 5 000 tasks was timed in Chrome. A separate reviewer, given the code and no conclusions, looked for security and data-loss defects.

## Changed in the format

| # | Was | Now | Why |
|---|---|---|---|
| 1 | a task had `updated_at`, rewritten by every save | removed (TSK-0005) | With it, two people changing different fields of one task in two git clones always got a merge conflict, and a conflicted file is not read until it is fixed by hand. Measured with `git merge-file`: a change of status and a change of tags merge cleanly without the line and conflict with it. No planned feature needs the value; the file's own date tells it |
| 2 | a task that does not repeat had, in memory, a `repeat` table of empty fields | `repeat` is null | `if (task.repeat)` was always true: a mistake that code built on the model would make without any error |
| 3 | `weekdays` and `day` were accepted with a repetition counted from the completion | a warning (REC-0001) | Counted from the completion, the next date is that day plus the interval; there is no day to aim at |
| 4 | the writer left out, without a word, a property that is not a field | refused (STO-0026) | A misspelt or outdated name in the code that saves would lose its value in silence. Found by the generated tasks |

## Defects fixed

| # | Defect | Fix |
|---|---|---|
| 5 | Chrome and Edge write a file aside as `<name>.crswap`; seen by another tab or person while a save was under way, it was reported as a problem | ignored (STO-0028) |
| 6 | With `Tasks` for `tasks`, macOS and Windows would save tasks into a folder the reading never lists, and they would seem to vanish | reported as an error (STO-0014) |
| 7 | A person left out of `people.toml` by an error brought a second, false problem on every task that names that person | a reference into a file read only in part is not reported |
| 8 | Completions of the same moment, and tags that become the same text when written, gave different files for the same content | one order, no repeat (STO-0011) |
| 9 | Two traceability markers on consecutive lines make StrictDoc refuse the file, and no test said so | `tests/docs.test.js` checks it |

Found by the separate reviewer:

| # | Defect | Fix |
|---|---|---|
| 10 | A file saved in another encoding than UTF-8 was read with its accents replaced, and the next save wrote that over them. A change that only broke the accents was not seen as a conflict | reported, left out and never written (STO-0014) |
| 11 | With Windows line endings, as git can give on a checkout, every text of several lines gained a carriage return on each line, one more at each round | the line endings of the file are not part of its texts (STO-0015) |
| 12 | A person whose id looks like a day that does not exist (`2026-02-30`), given a role, made TABS write a `settings.toml` it then refused | what stands before `=` is a key |
| 13 | The writer accepted a moment such as `25:00`, an invalid key, an id used twice and a number in place of a text, which the reader refuses or reads differently | refused (STO-0026) |
| 14 | A moment such as `9999-12-31T23:59:59-01:00` was read into a value that could never be saved | an error when read |
| 15 | A save that succeeded was reported as failed when another program held the file just after it | it is a success |
| 16 | One 5 MB file could give half a million problems and a page of 44 MB | at most 100 errors and 100 warnings a file, 500 on the page |

## Looked at and kept

- **`repeat.day`**, added in M1 and not in the plan: without it a task due on the 31st stays on the 28th after February.
- **`position` as a whole number.** A task put between two others takes a number between theirs. When none is free, the neighbours are renumbered and their files change: rare, and written in Data Format. A text rank that never runs out was weighed and not taken: it is harder to read and to edit by hand.
- **One file per task, in one folder.** 5 000 tasks open in about one second and are checked for changes in half a second in Chrome's own file system. A folder for archived tasks can be added later without changing the files that exist.
- **A time as `"14:30"`**, a string, with TOML's own `14:30:00` accepted when read.
- **Four fixed statuses**, so the board has four fixed columns.
- **An unknown key blocks the file.** A field added by a later version makes an older one read the task and not write it: nothing is lost, and everyone must update to edit that task.
- **`settings.toml` and `people.toml`** equal to ContractMgr2's, checked by a test against its code.

## For later milestones

| Milestone | To decide |
|---|---|
| M2 (repetition) | When a task counted from the due date is completed late, whether the next date is the next of the pattern or the next that is still to come. What happens to a reminder at a fixed moment when the task moves to its next date. Both are behaviour, not format |
| M2 (links), decided | `key` in `[[kind:key]]` of the notes is as in ContractMgr2's journal links: a contract by its number, a person by reference, the others by id |
| M3, decided | A save is refused while the folder it goes into has a problem of its own (`Tasks` for `tasks`, a file named `tasks`): STO-0042. New ids of checklist lines and reminders are as long as those of tasks, so two copies of the folder never give the same one. A short id written by hand is accepted: it is unique in the task only |
| Gate B, decided | `People.toml`, with other capitals, on a disk that takes both names for one file: nothing is saved to `people.toml` while it is there ([Gate B Review](Gate%20B%20Review.md)) |
| Gate B, decided | A file replaced outside, behind an open form, by one this version can't read (a newer schema, another encoding) is never written over, asked or not ([Gate B Review](Gate%20B%20Review.md)) |
| M7 | A message of its own for a file with git's merge markers; today it says the file is not valid TOML. Changes to fields on neighbouring lines (status and priority) still conflict in git |

## Accepted

A whole number written as `1.0` is read as 1, and one near 2^53 written with a fraction is rounded: TOML's reader gives no difference between them, and no field needs such numbers.

## Not done

A folder chosen by hand in the browser was not tested (it needs a click: WEB-STO-001, WEB-STO-005). The 5 000 tasks were timed in the browser's private file system, not on a disk or a network drive. semgrep is not installed.

The security findings of the separate reviewer and what was done with each are in [the SAST report](security/sast-report-2026-12-27-gate-a.md).
