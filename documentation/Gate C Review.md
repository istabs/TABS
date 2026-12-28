# Gate C Review: restricted folders

The review of rows 1 and 2 of M9 ([PLAN.md](../PLAN.md)): the workspace that joins the base folder with the restricted ones, the model of several folders, and the services over them. It was made on 2026-12-27, before the shell and any page use them. It looked for three things: something of a restricted folder written where others read it, a task lost, and folders or copies taken for one another. It records what was changed, what was looked at and kept, and what the next rows must do. The earlier reviews are [Gate A](Gate%20A%20Review.md), of the format, and [Gate B](Gate%20B%20Review.md), of the write side.

**How it was done.** The code was read by a model that did not write it, and at the same time by a separate reviewer that was given the code and no conclusions. Each of the two proved what it found with a script that runs the real modules. Random sessions were run over a base and two restricted folders: every service, moves agreed and not, copies removed, changes made elsewhere, folders that go away and come back, and the storage failing before or after any of its operations. After every action they check that nothing of a restricted folder is in another one unless its person agreed to move it there, and that every task nobody deleted is in a folder; every few actions, that the workspace shows what a new reading gives. 3 600 sessions and 272 000 actions pass on the code as it is now, and the same sessions fail on the code of row 2; 40 of them run with the tests (`tests/folders-random.test.js`). The reviewer ran 1 200 more of its own. One folder attached twice was tried in Chrome on real folders of its own file system.

## Decided

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | Does the gate of the workspace hold only what the services ask today? | No: it refuses whatever asks. A task is written in its own folder only, and only a move takes it to another; a list or a link that is not known is refused; a restricted folder takes lists and tasks and nothing else | The services were right, but the gate let through a task saved "in the base" by its `folder`, people written into a restricted folder, and an undo that wrote a list that is not known. A page or a later service that is wrong must not be what puts a title where everybody reads it |
| 2 | May the copy of a task be removed by what is remembered of the task? | No. The task itself is read again, at that moment, where it is kept; if its folder can't be read, or its file is no longer as it was, the copy stays | A folder lost after it was read keeps showing what was read. "Remove the other copy" compared the copy with that memory and removed it: the last copy, if the folder did not come back as remembered |
| 3 | Which of two copies in two restricted folders is the task? | The one of the folder whose lists have the lowest id; without lists, the first by name. Never the order the folders were attached in | That order differs from one device to another. Two people were each shown another copy, could change it, and each remove "the other": after synchronisation there was none |
| 4 | A link to a task that is not found, in a task that leaves a restricted folder | Refused: the person removes the link first. From the base it goes with the task | The task named may be one of that folder whose file is away for a moment, and its id would be read by everybody. What a task of the base holds is no news to anybody |
| 5 | A task from one line that names a list, while the lists of an attached folder are not known | Nothing is added, and it says why. Without a list it is added to the base, as before | `Fire Ana ^Work` went to the "Work" of the base while the folder that has the other "Work" could not be read, or its file of lists was not understood. The form, where the folder is chosen and shown, still works |
| 6 | Is an empty file the task of its name? | No (STO-0038: it is no record) | A save cut after the browser made the file left an empty file in the restricted folder. It was "the task", the whole one in the base was "the other copy", and the task was in no view, with nothing the application could do |
| 7 | The copy the base keeps while its restricted folder can't be read (decided by the owner in row 2: it is shown and can be changed) | Kept. Checked: it can be changed, linked, moved and deleted; when the folder is back the two are told apart and nothing is lost | |

## Defects fixed

Each started with a test that failed (`tests/gate-c.test.js`).

| # | Defect | Fix |
|---|---|---|
| 1 | **A task lost.** "Remove the other copy" removed the copy in the base while the restricted folder, lost since it was read, no longer had the task | Decision 2 (STO-0050) |
| 2 | **A task lost.** One folder attached twice (the same share reached by two ways, or the base attached to itself when it has neither people nor settings) showed every task as a task and its copy. "Remove the other copy", and a move from one to the other, removed the only file | After a copy or the old file of a move is removed, the file that must be left is looked for; found gone, it is written again and the error says that the two may be one folder (STO-0052). The same holds when two people each remove one of the two files at the same moment. Row 3 must also refuse such a folder when it is attached |
| 3 | **A task shown in the wrong folder, then written there.** The page runs a service again, after "Overwrite", on an object made from the repository. A move made through it left the workspace with the model of before the move, and the next change of the task, now restricted, was written in the base | Every member that changes the workspace works on the workspace itself (STO-0048). Found by the reviewer; it would have appeared in row 3 |
| 4 | Decision 3: two devices, two different copies shown | STO-0050 |
| 5 | Decision 6: an empty file hid the task | STO-0050. When the file that is the task is not understood, the problem of the other copy no longer says that it "is the one shown" |
| 6 | A move was said to be done when the folder it left had gone away in the middle: the storage reads a folder that is no longer there as a file that is not. The old copy came back with the folder, and between two restricted folders it was the one shown again | "Gone" is believed only of a folder that can still be listed; otherwise the move says that the task may be in both (TSK-0013) |
| 7 | In a move to a folder with no other file, when both files were then found gone, the task was not written again, and the error said "it may be in both folders" | It is written straight to the storage |
| 8 | A restricted folder that the application itself left with no file (its last task deleted or moved out) became "unavailable: it had files and has none" | A folder the application emptied is an empty folder (STO-0049) |
| 9 | Decision 4: a link to a task not found left the restricted folder with its task | LNK-0005, TSK-0013 |
| 10 | Decision 5: quick add guessed the list | TSK-0014 |
| 11 | Decision 1: the gate. Also a move of a task that others link to from outside the folder it goes to, a `folder` that is no text (it fell to the base), and a link that is no text (an error of the language) | SEC-0008 |
| 12 | A task changed elsewhere while it was being moved was told as a failed write, with the words "or overwrite it" | It is a conflict that can only be reloaded |
| 13 | `move_to_folder` without a folder was a save that took the task out of its list | Refused |
| 14 | Two folder names that differ only in what nobody sees (composed and decomposed accents, marks of no width) got the same label | They are one name, and the second is numbered |
| 15 | The question of a move did not say that the calendar file kept in the folder the task leaves still has it | It says so. Saving that calendar again by itself is for row 4 |

## Looked at and kept

- **Positions on the board.** A new task of the base goes after the last task of every folder, and dragging a restricted task between two tasks of the base may give one of them a new position. So the gaps between the positions in the base hint at how many tasks a person can't see, never at what they are. Numbering each folder apart would give two people two different orders of the same board. It is a limit to state in the manual.
- **What a person types** in the title, the notes or a tag of a task of the base is their own text and is not looked at. In quick add only a word that begins with `^` is taken for a list.
- **Deleting a task of the base while a restricted folder can't be read** is allowed, though a task there may link to it. A link to a task that is gone is only a warning, as it already is for a file that is not understood (TSK-0012). A person is not deleted then (PPL-0003), as a person who is gone leaves a task assigned to nobody.
- **A move with other changes that stops half-way** leaves two copies that differ. The application shows one, reports the other and names the fields that differ; it does not choose. The one not needed is then removed by hand, in the shared folder. A question for the owner is below.
- **Two devices at the same instant.** A change made on another device to the old file, between the last check and its removal, is lost with that file; the task is whole in the new folder. Two people who move one task to two folders leave it in both, which is reported. No lock reaches a second device.
- **A folder that only one side can read.** Who has only the base can delete a task or a person that a restricted task names, and can add a list or a task with an id that a restricted folder uses, if they come to know it: the restricted folder then shows a problem, or is not joined, and nothing of it is shown to them.
- **A listing that fails in the middle of a save** reaches the page as the storage's own error, as with one folder. Nothing is written.
- **A board move whose neighbour is in a share that turns out to be read only** writes the task moved and then fails, as any move whose second write fails (STO-0020). The browser can't say beforehand that a share is read only.
- **Names.** A file of the base whose name begins with the label of a folder and `: ` can only be a file that is no record, and is at worst counted as that folder's when a delete waits for files not understood.
- Found sound by the reviewer: the spelling of a tag is never taken from another restricted folder; lists, their order and their names are of their folder; hostile values of `folder` through the services are refused or read as not given; every cut of a move leaves the task on disk; three copies; each role on each new action; the calendar of a folder has its tasks only.

## For the next rows

| Row | To do |
|---|---|
| 3 (shell) | Refuse to attach a folder that is the base or one already attached (`isSameEntry`), and when one is chosen again for a folder that could not be read (`retry` with another storage), that it is that folder. Take `Moving` as a question and `folder` and `unavailable` as refusals with their own text. Hide what changes records by the state of the record's folder, not only by `repo.readOnly`: a restricted folder can be written while the base is open for reading only. Keep `had` of each folder from `folders()[i].files` |
| 4 (alerts, calendars) | After a move out of a folder that keeps a calendar file, save that calendar again, or offer to. *Done in row 4: the task is taken out of it (ALR-0014)* |
| 5 (pages) | *Done in row 5 (UI-0039, STO-0050).* The form asks on `Moving` and saves again with `fields.move`. Problems shows both copies of a task and offers "Remove the other copy" only for the copy that is not shown. Quick add says the folder, and its refusals as they are. A page must not ask `seen('lists', key)` for a folder that was detached. Draw the label of a folder escaped |
| 7 (manual) | The limits above: positions, what a person types, the calendar after a move, removing by hand a copy that differs |

## A question for the owner, answered

After a move with other changes stops half-way, should row 5 let the person remove the copy that is not shown from the application, after it shows the fields that differ and asks, or keep rule 8 of the plan (the person compares, and removes the file by hand)?

**Answer (2026-12-27):** row 5 offers it, after showing the fields that differ and asking.

## Not done

A folder chosen by hand in the browser, a shared or synchronised folder, and a share that is read only were not tested: the shell that attaches them is row 3. Edge and Windows were not tried. The reviewer's findings and what was done with each are in [the SAST report](security/sast-report-2026-12-27-gate-c.md).
