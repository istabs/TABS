# User Manual

TABS keeps your tasks as text files in a folder you choose. There is no account and no server: whoever has the folder has the tasks. This manual is for the people who use it; to set it up, see [Installation](Installation.md).

- [Start](#start)
- [The header](#the-header)
- [Who am I?](#who-am-i)
- [Adding a task](#adding-a-task)
- [The lists of tasks](#the-lists-of-tasks)
- [A task](#a-task)
- [Tasks that repeat](#tasks-that-repeat)
- [The journal of a task](#the-journal-of-a-task)
- [Links between records](#links-between-records)
- [The board](#the-board)
- [The calendar](#the-calendar)
- [Alerts](#alerts)
- [Lists, tags, people and settings](#lists-tags-people-and-settings)
- [Working with others](#working-with-others)
- [Restricted folders](#restricted-folders)
- [Problems](#problems)
- [Installing it, and new versions](#installing-it-and-new-versions)
- [What TABS does not do](#what-tabs-does-not-do)

## Start

Open the application and press **Choose a folder…**. Chrome or Edge ask you to allow the changes. An empty folder is fine: TABS writes what it needs as you go.

Next time, the browser offers **Reopen folder** with its name, or opens it at once if you kept the permission. This holds for the same address only: opened from another address (or by double click), TABS does not know the folder, and any other application served from the same address could reach it.

In Safari or Firefox, **Open a folder (read only)…** shows a folder without changing it.

**Try it with the example data** opens a demonstration in memory: nothing is saved, and reloading starts again. Its dates are always around today, and it starts as an administrator of the example.

A folder of ContractMgr2 can be opened too: TABS uses its people and settings and leaves its other files alone.

**Settings** → **Close this folder**, at the bottom, goes back to the start page. Above it, **Licence** names the holder of the rights and links the licence and the source code; on the published site the licence needs a connection.

## The header

The name TABS leads to Today. Beside it are the version and the name of your organisation, or of the folder. The entries are **Today**, **Upcoming**, **Tasks**, **Board**, **Calendar** and **Settings**. At the right are the bell, the choice of theme (light, dark or the system's) and **Who am I?**.

The number beside **Today** is how many open tasks are overdue or due today: yours and those of nobody. It turns red when one is overdue.

## Who am I?

Choose yourself at the right of the header. TABS then knows which tasks are yours, signs what you add and complete, and shows what your role allows.

| Role | May |
|---|---|
| Viewer | read |
| Editor | also add, change and complete tasks, write in their journals, and add and change lists, people and titles |
| Administrator | also delete lists, people and titles, and change the organisation, the reminder defaults and the roles |

In a folder that gives no roles, everyone is an administrator. A person without a role in a folder that gives some is a viewer.

The choice is kept in this browser, for this folder. **It is not a sign-in**: whoever can write the folder can change its files.

## Adding a task

Type it in the box above any list of tasks and press Enter:

`Send the minutes !high #meeting ^Work due:tomorrow 14:00`

| Write | For |
|---|---|
| `!low` `!medium` `!high` `!urgent` | the priority |
| `#tag` | a tag |
| `@ref` | the person, by their reference |
| `^list` | the list |
| `due:` `start:` | a day: `2027-01-05`, `today`, `tomorrow`, `mon` to `sun`, `+3d`, `+2w` |
| a time after `due:` | the time it is due |

What TABS does not understand stays in the title, and it says so. [Tasks](Tasks.md) has the full rules. **New task…** opens the form with every field.

## The lists of tasks

- **Today** holds what is overdue and due today; **Upcoming** what is due later. Both are grouped by date and show your tasks and those of nobody; **Show everyone's** adds the rest.
- **Tasks** lists every task, with search, filters, sorting and groups. Search looks in titles, notes, tags and checklists. All of it is in the address, so a view can be kept as a bookmark.
- **Done** (a link on **Tasks**) holds what was completed. Overdue tasks alone are at the address ending `#/overdue`.
- Archived tasks are hidden unless you tick **Archived** and press **Filter**.

Tick the box beside a task to complete it; untick it to reopen it. The message that confirms a completion offers **Undo** for a few seconds. If a task changed since the page showed it, ticking it does nothing: TABS says so and shows it as it is now.

**Open as** chooses what happens when you press a task's title: a page of its own, or a panel beside the list. The choice is kept in this browser.

## A task

Its page shows everything about it, and below the notes its [journal](#the-journal-of-a-task). There you can tick the lines of its checklist, and **Edit**, **Archive** or **Delete** it. A task that others link to cannot be deleted: archive it, or remove the links first. Deleting a task deletes its journal too.

In the form, a title is the only field needed.

- **Checklist:** one line each. **Add a line** gives another; a line left empty is removed.
- **Reminders:** so long before the due moment (the task needs a due date), or at a moment you choose. **Add a reminder** gives another; a reminder left empty is removed, so empty its fields to delete one.
- **Tags:** separated by commas.

## Tasks that repeat

In the form, under **Repeats**, write how often in **Every** and choose days, weeks, months or years. Leave **Every** empty for a task that happens once.

- **Counted from the due date** (the usual): every Monday, the 31st of each month. Completing late moves the task to the first date still to come, and the message says how many dates were passed over.
- **Counted from the day it is completed**: "ten days after the last time I did it".
- For weeks you can choose the weekdays. For months and years, **On day** fixes the day of the month; a shorter month uses its last day.
- **Until** ends the repetition. When no date is left, the task is done.

Completing a repeating task moves the same task to its next date: the checklist is cleared, the start date and the fixed reminders move with it, and the page of the task keeps the **Past completions**. **Undo** puts back the old date.

## The journal of a task

Below the notes, on the page of a task and in the panel, is what happened to it: what people wrote, and what was changed. The newest is first and the creation of the task last. The changes made in one save are one entry, each line saying who and when.

- **Written by people:** type in **Write in the journal** and press **Add**. Any editor or administrator can. The text is plain, up to 5000 characters, and `[[task:3]]` or `[[person:CSA]]` are links as in the notes. Its author and administrators can **Edit** or **Delete** it; a corrected entry says when, and by whom if it was not its author. An entry nobody signed can only be changed by an administrator.
- **Noted by itself:** every change of title, list, status, priority, start, due date and time, repetition, assignee, tags, links, reminders, checklist and archive. Of the notes it says only that they changed, not what they said. It cannot be changed or deleted in TABS.
- **Written only** hides what was noted by itself; **All** shows it again. Only the first 50 rows show until you press **Show all**.
- What you are writing is kept while the page redraws, and you are asked before it is lost. If someone changed an entry while you were correcting it, yours is refused: your text stays, and the page shows what the entry says now.

**The journal is not proof.** **Who am I?** is a choice, and whoever can write in the folder can edit the file. It helps people remember.

**What is not in it:** changes made by hand in a file, by an older version of TABS or by ContractMgr2; dragging a task up or down within its column; and anything before version 1.5.0 (the **Past completions** of a repeating task still cover earlier completions).

**When it can't be written** (a file another program holds, a disk that is full, a share that refuses), the task is saved all the same, and a notice above every page says so and why. The lines are kept and tried again with each save and each minute. **Closing the page before then loses them.** Three changes that are exactly equal within one second may be kept as fewer.

**Two people who change one task in two git clones** get the conflict in its journal too; resolve it as in [Shared Folder and Git](Shared%20Folder%20and%20Git.md). A journal that is not understood is said in its section and does not stop the task from being shown.

## Links between records

In the form's **Links**, write `task:3 person:2 contract:12`. In **Notes**, `[[task:3]]` or `[[person:CSA|Carla]]` becomes a link: a person is named by their reference, the others by id. TABS follows links to tasks and people. Contracts, tenders, suppliers and scopes are ContractMgr2's records and show as text.

An address can also start a new task: `#/tasks/new?title=Renew+the+licence&link=contract:12` opens the form with the title and the link filled in. Nothing is saved until you press **Save**.

## The board

**Board** has a column for each status: To do, Doing, Waiting, Done. Drag a card to another column, or up and down in its own. The arrows on each card do the same with the keyboard or on a phone. A task put in **Done** is completed, and the message offers **Undo**. The order in a column is the same for everyone who uses the folder.

## The calendar

**Calendar** shows a month or a week, with the week numbers (ISO 8601), weeks starting on Monday. Drag a task to another day, or use its arrows **‹ ›** to move it one day (in the month they appear when you point at the task or reach it with the keyboard). Press the number of a day to add a task due on it. **Today** comes back to the present.

The board and the calendar have the filters of the list.

## Alerts

The bell leads to **Alerts**. The number beside it is how many reminders wait for you; the tab's title starts with it too.

- When a reminder comes due, a message shows in the page. To get it also while TABS is behind other windows, press **Allow notifications…** on that page.
- Each one that waits can be put off for **10 min**, **1 hour** or until **Tomorrow**, or dismissed. Completing the task removes it.
- **On this device** chooses whose tasks remind you, and a reminder for tasks that have none.
- With TABS closed, only a calendar file is certain to remind you: **Download** it there and import it into your calendar program.

A task added after the moment its reminder would have come reminds when it is due. A hidden window goes on reading what others change, every minute, unless a form was left with something not saved. [Alerts](Alerts.md) says which reminders you get and how punctual they are.

## Lists, tags, people and settings

**Tasks** → **Lists and tags** (also under **Settings**) shows the lists with their open tasks. The arrows change their order. A list with tasks in it cannot be deleted: archive it instead. A tag exists while a task has it.

**Settings** also leads to **People** and **Titles**, who tasks can be given to. A person who is assigned, linked or has a role, and a title someone holds, cannot be deleted: TABS says what holds them.

An administrator changes the organisation's name and time zone, when a task with only a due date counts as due (**Due at**), how long before it to be reminded (**Remind before**) and the role of each person. A folder that gives roles must keep at least one administrator. In a folder that ContractMgr2 also uses, delete people in ContractMgr2.

## Working with others

Put the folder where the others reach it: a shared drive, a synchronised folder or a git repository. [Shared Folder and Git](Shared%20Folder%20and%20Git.md) says how for each.

- TABS reads the folder again when you come back to the window, and every minute while you have it in view. It waits while you type, drag or have something not saved.
- If someone changed a record while you were changing it, TABS asks before it saves. **Reload** shows the record as it is now, and **Put back what I typed** then puts your changes, and only those, over it. **Overwrite** keeps yours instead of theirs; it is not offered for lists, people and settings, which share one file.
- Leaving a form with something not saved asks first. The browser's Back button does not ask.

## Restricted folders

A restricted folder keeps lists and tasks that only some people can open. It is a folder of its own, shared with those people only, and you attach it to your data folder on each computer. It needs Chrome or Edge.

1. Create an empty folder outside the data folder and share it only with who may see it. Its name is what the pages show for it.
2. **Settings** → **Restricted folders** → **Attach a restricted folder…**, and choose it.

Do step 2 on each computer of each of those people. Its tasks then show together with the others. Nothing in the data folder says that it exists: someone without it sees no trace. A folder inside the data folder can be attached too, but whoever opens the data folder can open it, unless it has permissions of its own.

- **What is kept in it is marked** with the folder's name in the lists of tasks, the board, the calendar, the alerts and the task's page, and the filter **Every folder** shows the tasks of one folder only. **Lists and tags** shows the lists of each folder apart; a new list is kept in the folder you choose in its form.
- **To put a task in it,** choose one of its lists, or its **No list**, in the task's form: the lists are under the folder each keeps the task in, and the form says **Kept in…** below them. TABS says who will be able to open the task and asks before moving it. A journal always goes along into a restricted folder. You need to be allowed to change both folders. A task links to tasks of its own folder or of the data folder: a move that would break that is refused, naming the tasks. What was once in the data folder stays in the old versions the share keeps.
- **Moving a task out of a restricted folder**, when it has a journal, asks whether the journal goes along. **Move without the journal** (the usual) loses it: the new one says only that the task came from another folder. **Move with the journal** lets whoever can open the new folder read all of it, including what people wrote. A journal that can't be read holds the move back.
- **Adding a task in one line** says where it was kept. If `^list` is unknown, or names lists of two folders, nothing is added.
- **A folder that can only be read** shows its tasks but nothing of them can be changed, and it is not offered for new ones.
- **A task in two folders** (a move that did not finish) is listed in **Problems**, with what differs between the two copies. Look at it, then press **Remove the other copy**: the one shown stays. The journal of the copy is joined to that of the task; when the copy is in a restricted folder and has a journal, you are asked first whether to keep it. A long text is shown whole, with the place where the two part. The button is not there while one of the two can't be read or is not understood whole, and a copy that other tasks of its folder link to stays until those links are removed.
- **Two tabs:** what you attach or detach in one tab is done in the others when you go to them, and before they save anything.
- **A form whose folder went away** keeps the folder you chose and can't be saved until the folder is back or you choose another.
- **A share that does not answer at all** (a network drive that hangs, without an error) is waited for 30 seconds. Then TABS goes on without it, and the notice above the page says that it did not answer. It is used again within a minute or two of answering; **Try again** asks it at once and waits another 30 seconds. While TABS waits, what you save waits too. The data folder itself has no such limit, nor has a change being saved: if one of these hangs, reconnect the network, or disconnect the drive, and reload.
- **When it can't be used,** a notice above every page says why: the browser has to be asked again, the drive is not connected, the folder was moved. Press **Try again**. Meanwhile the page does not show its reminders, and forgets nothing you did with them. If the folder was moved, detach it and attach it where it is now.
- **When it has no file any more,** TABS does not take it for empty. Press **It is empty** only if you know that its tasks were deleted.
- **Its reminders** come with the others, from when you attached it. Its calendar file is its own ([Alerts](Alerts.md#restricted-folders)).
- **Detach…**, in Settings, stops showing it on this computer, and removes its coming reminders from it. No file is changed.

### What a restricted folder does not protect

The permissions of the share are what keeps others out; TABS only avoids writing restricted text where they read.

- What was once in the data folder stays in the share's old versions and in copies people already have. Create a sensitive task directly in the restricted folder.
- What was **written in a journal** and moved with a task out of the folder is read by whoever can open the new one.
- What **you type** in the title, notes or tags of a task of the data folder is read by everybody: TABS does not look for restricted names in it.
- A computer that attached the folder keeps the titles of its coming reminders, and its notifications show them: on a shared or locked screen others can read them.
- Someone with only the data folder can delete a person or a task that a restricted task names. The restricted task then shows it as not found.
- The order of the board is one for everybody, so gaps in it can hint at how many tasks someone does not see, not at what they are.
- **Download** of the calendar file has the tasks of every folder that is open: keep that file where only you can open it.

## Problems

When a file of the folder has something wrong, the header shows how many problems there are; press it for the list, with the file, the place and the reason.

- An **error** means part of the file was not understood. TABS does not write that file until you correct it, so nothing in it is lost.
- A **warning** is a rule not followed, such as a start after the due date. The value is kept.
- A **copy** left by OneDrive, Dropbox or a similar program is not read: compare it with the original, move over what is missing, and remove it.
- A **journal left behind**, whose task is gone or is in another folder, is listed here: it says what happened to the task, to whoever can open the folder. Remove it, or put it beside its task.

Files can be corrected in any text editor ([Data Format](Data%20Format.md)).

## Installing it, and new versions

Opened from an address, the browser's address bar offers to install TABS as an app with its own icon; after the first visit it opens without the network. When a new version is ready, TABS says so and offers **Reload**.

## What TABS does not do

- It sends nothing from a server: no e-mail, no push to your phone. With TABS closed, use the calendar file.
- It does not protect the files: roles decide what the pages show, not who can read or write a folder. Use the permissions of your drive for that, and [restricted folders](#restricted-folders) for what only some may see.
- A journal is not an audit trail: see [its limits](#the-journal-of-a-task).
- It keeps no backup: keep the folder in something that does (a drive with versions, a sync client, git).
