# Gate B Review: the write side

The review of everything between an action of a person and the files of the data folder, made on 2026-12-27 after milestone M3 and before any page is built on the services. It records what was changed, what was looked at and kept, and what later milestones must do. The first review, of the format, is [Gate A Review](Gate%20A%20Review.md).

**How it was done.** The two cases Gate A left open were reproduced, one of them on a real disk that ignores capitals. Each service was run again as the page will run it after "Overwrite" (on a repository whose saves are forced), which no test had done. Two tabs and a synchronisation client were run against one folder at random: 10 800 sessions, a million actions, checking that nothing is written over a text its writer never read, that no form is saved over a text it was not drawn from, that every file written is read back whole, and that every refusal is one of the two kinds promised. A move on the board was stopped after each of its writes, in 8 638 cases. A separate reviewer, given the code and no conclusions, looked for data loss, races and hostile input, and proved each finding with a script; all were looked at, and what was done with each is in [the SAST report](security/sast-report-2026-12-27-gate-b.md). Each of the 44 new checks was then switched off in a copy to see that a test fails.

## Decided

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | May "Overwrite" write over a file changed elsewhere into one this version does not understand (a newer version's, another encoding, too large, not TOML, a part it would leave out)? | No, asked or not: nothing is saved, the folder is read again and the problem is shown (STO-0043) | A blocked file is never written, so that what is not understood is not lost. The conflict question was a way round that rule |
| 2 | May "Overwrite" write over `settings.toml`, `people.toml` or `tasks/tasks.toml`? | No: only reloading is offered (STO-0044). A task, which has a file of its own, may still be overwritten | These files hold many records. Written over whole for one changed name, `settings.toml` lost a contract number ContractMgr2 had given meanwhile, and the lists a list another person had added, with the tasks in it. Both were reproduced. Making the change again after a reload costs one field |
| 3 | `People.toml`, in other capitals | Reported as what it is, and nothing is saved to `people.toml` while it is there (STO-0042). The same for the other two names | On a disk that ignores capitals the two names are one file. It was not read, the save found "a change made elsewhere", and "Overwrite" replaced every person in it. Reproduced on this computer's disk; with the fix the save is refused and works once the file is renamed |
| 4 | Is a save refused while its folder has a problem of its own? | Yes (decided in M3, STO-0042); here also for a problem that appeared since the folder was last read | |
| 5 | What is a form's save compared with? | With the text the form was drawn from, which the form keeps and gives back (`repo.seen`, STO-0045) | The repository compared with the text it had last read. Any action that reads the folder again (a delete, a quick add that names a list, a move on the board, the window getting the focus) made that the newer text, and a form still open was then saved over a colleague's change without a question. Found by the reviewer; in the random sessions 64 of 600 lost a change this way without the text given back, and none of 4 800 with it |
| 6 | Is a field sent as `undefined` given? | No: it stays as it is. `null` and an empty text empty it. An empty status keeps the status | A page that builds its fields from a form it shows in part emptied the due date, the notes, the checklist and the reminders, and reopened a task that was done |

## Defects fixed

| # | Defect | Fix |
|---|---|---|
| 1 | Moving a task on the board may renumber its neighbours. A neighbour changed elsewhere made the move a conflict about that neighbour, and "Overwrite" wrote the old neighbour back over the change, for a move the person made to another task | The neighbours are read again before they are renumbered, so the change is kept and nothing is asked (BRD-0003). The task moved is still compared with what the page showed |
| 2 | Undoing a completion wrote whatever the page gave back as "the task before": a wrong value created the file of another task, and an empty one failed with an error of the language | What is kept for the undo is the text of the task's file. It is read back as any file of the folder is, and written to that task only |
| 3 | A task whose file had become unreadable was said to "no longer exist" | It is said to be there and not understood, with what to do |
| 4 | Tags given as something that is neither a text nor a list became the tag `[object Object]` | No tag |
| 5 | The rule that roles keep an administrator counted a role of administrator left to an id that is no person. The only real administrator could give the role up, and nobody could change the roles again | Only people of the folder count; a role left to nobody can be taken away, and only that |
| 6 | A person, a title or a list was said to "no longer exist" while its file was only not understood or in use; so was the target of a link | Said to be there and not known, with what to do |
| 7 | A move on the board that failed half-way left tasks nobody had moved in another order: the neighbours written jumped over those that were not | The neighbours are written in the order that never lets one pass another, whichever write fails; the task moved is still written first |
| 8 | Reopening a task after the last date of its repetition left the completion it took back, when another computer's clock had dated an older one later | The completion made at that moment is the one removed |
| 9 | A checklist or reminders given as something that is not a list emptied them | Refused, naming the field |
| 10 | A role that was not a text (a list holding `admin`) passed every check of the services | A role is a text of the actor itself |
| 11 | A tag the task holds that is too long stopped any other tag being added; a checklist line it holds without a text was dropped by any change to the checklist; a task dropped on itself in another column did not move; a value that can't be compared (it holds itself) failed with an error of the language | Each corrected, with a test |
| 12 | The refusal of a save built from an older reading said "another change was saved" when the folder had only been read again | It says either |

## Looked at and kept

- **A change made elsewhere to one task is asked about, not merged.** Applying a click to the task "as it is now" would complete a repeating task twice when two people complete it within the same minute: the second click would complete tomorrow's. The question shows the second person that it is done.
- **Two tabs acting in the same instant** can leave a task in a list, or assigned to a person, that the other tab deletes: the delete looks at the folder and writes a moment later, and only the write is held back between tabs. The reviewer found it too. It happened in about 3 of every 1 000 random sessions, which act far closer together than people do. The result is a warning in *Problems* that names the task. The same can happen between two computers, where no lock reaches; the warning is the remedy in both cases. Holding every tab back while a whole folder is read would close it between tabs only.
- **What the page gives back for an undo** is written to that task only, and only when the reader takes it whole; its links are not checked again, as they are the ones the task had. A page that forged it could as well call the save.
- **Tags and links given as one text** (separated by commas, by spaces) can't give back a tag that holds a comma or a link that holds a space, which only a file written by hand has. Pages give lists.
- **"Overwrite" on one task replaces the whole task**, the fields the other person changed included. That is what the question says.
- **Deleting a person who created or completed tasks** is allowed, and leaves no problem: they read as nobody.
- **A save that changes nothing writes nothing**, and so does not notice a change made elsewhere.
- **Limits.** 2 000 tags, 5 000 links or reminders, 20 000 checklist lines and notes of 2 MB are saved and read back; past 5 MB the save is refused before anything is written.
- **Values of the wrong kind** (numbers, objects, `__proto__`, ids that are no ids) in every argument of every service are refused or read as empty; none reaches a file or a path.

## For later milestones

| Milestone | To do |
|---|---|
| M4 (every form) | When a form is drawn, keep `repo.seen(kind, id)` (`'task'` with its id, `'lists'`, `'people'`, `'settings'`) and give it as the last argument of the save, also when the form is shown again with its errors. Give tags, links, checklist and reminders as lists, and leave out a field the form does not show |
| M4 (shell) | After a conflict, offer "Overwrite" only when the error has `overwrite: true` (`dialog.conflict(text, e.overwrite)`), and run the service again on a repository that forces. A refusal `blocked` with `changed: true` means the folder was read again: draw the page again, as for `busy`. Keep the folder unread while a form has unsaved changes (STO-0035), or its save would not see a change made elsewhere. Keep what was typed when a save is refused, so that "make yours again" is one click |
| M4, M5 | Keep `undo` as it is given and hand it back unchanged. A move on the board that renumbers neighbours reads the folder again: 0.14 s with 1 000 tasks in Chrome's own file system, more on a network drive, so show that it is working |
| M7 | The refresh each minute must also stand aside while a form has unsaved changes. [Plugging into ContractMgr2](Plugging%20into%20ContractMgr2.md) lists the three rules ContractMgr2's `repo.js` must take |

## For ContractMgr2

**Corrected in ContractMgr2 1.11.1 (2026-12-27), in its own repository.** Found by running its own code on a folder in memory; nothing was changed there from here. In ContractMgr2 before that version, "Overwrite" after a conflict on `settings.toml` wrote back the contract counter the page had read, so a number given meanwhile on another computer was given again. Its people, titles and other lists in one file each could lose records added elsewhere in the same way.

## Not done

A folder chosen by hand in the browser was not tested (it needs a click). The capitals case was run on a real disk through Node, not through the browser's file access, which was tested on its private file system, where capitals count. semgrep is not installed.

The findings of the separate reviewer and what was done with each are in [the SAST report](security/sast-report-2026-12-27-gate-b.md).
