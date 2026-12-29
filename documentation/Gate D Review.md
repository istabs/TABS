# Gate D Review: the journal of a task

The review of rows 1 and 2 of M11 ([PLAN.md](../PLAN.md)): the format of the journals, what a save notes of a change, the repository and the workspace that write them, and the services over them. It was made on 2026-12-29, before any page shows a journal. It looked for four things: a line or an entry lost without a message, a line that says what did not happen, text of a restricted folder's journal in another folder, and a save of a task held back by its journal. It records what was changed, what was looked at and kept, and what the next rows must do. The earlier reviews are [Gate A](Gate%20A%20Review.md), [Gate B](Gate%20B%20Review.md) and [Gate C](Gate%20C%20Review.md).

**How it was done.** The code was read by a model that did not write it, and at the same time by a separate reviewer that was given the code and no conclusions. Each of the two proved what it found with a script that runs the real modules. The reviewer also wrote random sessions of its own, with two tabs on the same three folders, a lock shared as the browser's is, the storage cut before or after any operation, and journals that can't be written for a while; after every step they compare each change really written to the file of a task with the lines of its journal and those that wait. The random sessions of the project (`tests/folders-random.test.js`) were run with new seeds before and after the fixes, and the reviewer's were run again after them. That second run showed that the first form of the fix of defect 6 noted a change twice when the person saved it again before any reading, and missed it when the next reading was one that keeps the file as it was read before: both were mended from failing tests, and what those sessions still show is under "Looked at and kept". Every condition added by a fix was then changed or removed, one at a time, to see a test fail.

Before the gate, by the owner's decision of 2026-12-29: an entry that is corrected says who corrected it last (`edited_by`, `edited_by_name`), besides when, since an administrator may correct the entry of another person.

## Decided

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | Is a file of a journal with nothing in it a journal to ask about? | No. It is not asked about, it holds no task back, and it goes with the old file of the task | The service asks only about a journal that holds something, and the workspace refused any file that was there: the two did not agree, and the task could not leave its folder whatever was answered |
| 2 | Does a journal that can't be written say something of its folder? | No. Only the write of a task tells that a shared folder is only to be read | One journal held by another program made a whole restricted folder "read only" until *Try again* in the settings. A journal is never to hold a task back |
| 3 | Lines that wait for a task that another tab, or another person, moved to another folder | Out of the base they follow the task: its journal always goes along. Out of a restricted folder they are dropped | Whether the journal of a task that left a restricted folder went with it was another person's answer, which is not known here: writing the lines where the task now is could show what that person chose to leave behind |
| 4 | A task whose write failed, and that the folder holds all the same | It is noted: the file is read back, and found as it was to be written the change is in the journal. The save is still told as failed, as before (STO-0020) | A share may do the write and lose the answer. The person is told the save failed, finds the task changed, and whatever they choose next the journal had no line of it |
| 5 | Who made a change, while the file of the people can't be read | Who the page said acts, without the reference; a person who is not among the people that were read is still nobody | A save that reads the folder again may find `people.toml` held by another program for that moment: the lines said for good that nobody made the change |
| 6 | Lines that wait for a task whose file is not in the folder | Not written while it is not there; dropped when a reading of the folder finds the task gone | They were tried again with the save of any other task: a task deleted elsewhere got a journal again, which nothing removes |

## Defects fixed

Each started with a test that failed (`tests/gate-d.test.js`).

| # | Defect | Fix |
|---|---|---|
| 1 | **A task held back.** A journal with nothing in it (a file a save interrupted left empty, or one a person emptied) kept its task in a restricted folder: the question was not asked, and the move was refused with "it was not said whether it goes with it", also when it was said. The same for the copy of a task | Decision 1 (TSK-0020) |
| 2 | **A folder held back.** An entry that could not be written, or a journal that could not be removed, in a restricted folder made the folder "read only": no task of it could be saved, the lines that waited were no longer tried, and reading the folders again did not mend it | Decision 2 (TSK-0018). Found by the reviewer |
| 3 | **A page held for good.** Moving a task out of a restricted folder that had stopped answering never returned: the service read the journal before anything else, with no limit and without a look at the state of the folder, where a change, an entry and the workspace's own move are refused at once | `ws.journal` refuses a folder that can't be read (TSK-0016, STO-0057). Found by the reviewer |
| 4 | **A data folder that could not be opened.** A `tasks/journal` that could not be listed (permissions on that one folder, a placeholder of a synchronisation client) failed the whole reading: no new task, no deletion, and the folder could not be opened, though the journals are known by their names alone | It is a problem of the folder, as when `tasks/journal` is a file; the lines wait (TSK-0016). Found by the reviewer |
| 5 | **A line lost.** Lines that waited for a task of the base were dropped without a word when another tab moved the task to a restricted folder of the same person | Decision 3 (TSK-0018, TSK-0020). Found by the reviewer |
| 6 | **A line lost.** A task whose write was done and then failed was never noted | Decision 4 (TSK-0017). When the file can't be read back at that moment, it is looked at once: by the next reading that can, or by the next save of that task. Found by the reviewer |
| 7 | **A line that names nobody**, while `people.toml` could not be read | Decision 5 (TSK-0017). Found by the reviewer |
| 8 | A journal written for a task that is no longer there | Decision 6 (TSK-0018). A task deleted while lines wait no longer gets a journal written to be removed at once |
| 9 | The reason why a change could not be told (a defect in the comparison) was lost when older lines of the same task were written by that save | It stays in `unnoted`, without lines, until the next save (TSK-0018). Found by the reviewer |
| 10 | Completing a repeating task took time in proportion to the square of its completions: 1.8 seconds for 40 000 of them, in a file anybody with the folder can write | A set; 24 ms. Found by the reviewer |

## Looked at and kept

- **Three equal changes within one second.** A line that is tried again is added only if the journal does not have it, as a write may fail after it was done; "the same" is the same second, person, field and values. So ticking, clearing and ticking one item again within a second, with the third write of the journal failing, loses that line: it is taken for the first. Telling them apart needs a mark in each line, which the format does not have. Both readers found it; nothing waits and nothing is said.
- **Lines that wait are in memory.** Closing the page, or detaching the folder, loses them, and so does a task that another person takes out of a restricted folder (decision 3), or into one that can't be read at the moment this page reads the folders again. The person was told when the journal could not be written; row 3 must say it on the page.
- **A write that could not be confirmed** (decision 4, when the file could not be read back) is in memory too. It is not noted when the page is closed before the folder answers again, nor when somebody changed the task before it could be looked at: found otherwise, it is a change made elsewhere.
- **A change made elsewhere is not noted**: by hand, by a version that does not know the journal, or by ContractMgr2. So are a task deleted elsewhere and written again by "Overwrite", and a move whose write in the new folder failed after it was done, which leaves two copies that differ (as [Gate C](Gate%20C%20Review.md) recorded): the person compares them, and removing the copy joins the journals.
- **A journal that is not understood in the folder a task goes to** refuses the move, also when the task has no journal to take along: the line that says it came from another folder would wait for good.
- **Deleting a task while `tasks/journal` can't be listed** says each time that its journal was not removed: whether it had one can't be told.
- **A journal left behind** by a move that stopped after the task was moved is reported under Problems, and the application does not try to take it along again: its lines from then on are in the new folder, and who puts the old file beside the task by hand must join the two.
- **A first reading that hangs** has no limit, as a save has none (M10). A folder already known not to answer is refused at once (defect 3).
- **`tasks/journal/A.toml`** is reported for its name. On a disk that ignores capitals it is also the journal of the task `a`: it is read and written as that, with what it holds kept.
- **Who made or completed a task** (`created_by`, `done_by`) is still nobody when the save reads the folder again and finds `people.toml` held. That is in the task's file and older than the journal; it is for the owner to decide with M11's release.
- **A journal is no proof.** "Who am I?" is a choice, and whoever can write the folder can edit the file. The manual is to say so (row 4).
- Found sound by the reviewer: every change written to the file of a task has exactly its lines, in a journal or waiting, with none false, none twice and none in the journal of another task, in 4 000 sessions of two tabs before the fixes, but for defects 5 and 6; no entry lost unless it was deleted, its task was, or "without" was chosen; nothing of a restricted folder in another unless agreed; `namesOf` leaves out a list of another restricted folder; "without" and "none" write only the bare line `folder`, also when it is tried again; the gate of the workspace refuses the kind `journal`; hostile journals (keys and ids named like members of JavaScript objects, arrays and tables 20 000 deep, 400 000 empty changes, a file over 5 MB) never hold a save back, touch no prototype and are read in linear time; names in `tasks/journal` that are not ids are problems and never the journal of another task; a file of a task that can't be read for one reading keeps its lines.

## For the next rows

| Row | To do |
|---|---|
| 3 (the page) | `ws.journal` is refused (`unavailable`) for a folder that can't be read: the section says so and does not wait. After each action and each reading, say what is in `repo.unnoted`: lines that wait with their reason, and an entry without lines, which is the reason why a change could not be told and is gone with the next save. Say that lines that wait are lost when the page is closed. Show who corrected an entry when it is not its author, and escape `edited_by_name` as `by_name`. A line or an entry with `by` and no `by_name` shows the person's reference of now |
| 4 (manual, UAT) | The limits above: what is not noted, lines that wait, three equal changes in a second, a journal left behind by a move, a journal is no proof. UAT by hand: a journal held by another program in a shared folder, and two computers |

## A question for the owner

While `people.toml` can't be read, a task that is created or completed by a save that reads the folder again is still written as made or completed by nobody (`created_by`, `done_by`), as since M3. Should that follow decision 5, and name who the page said acts? It is a change of what the task's file says, outside the journal, so it was not made here.

## Not done

A journal written by the browser in a real folder on a disk, a shared or synchronised folder with two computers, and a share that is read only were not tried: no page shows a journal yet. Edge and Windows were not tried. The reviewer's findings and what was done with each are in [the SAST report](security/sast-report-2026-12-29-gate-d.md); what was run against the served page is in [the DAST report](security/dast-report-2026-12-29-gate-d.md).
