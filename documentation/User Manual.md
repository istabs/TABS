# User Manual

This version shows and changes tasks, lists, tags, people and settings in a data folder, with a board and a calendar, reminds of them, and reports what is wrong in the folder.

## Start

Open the application and press **Choose a folder…** (Chrome or Edge ask to allow the changes). The browser remembers the folder and offers **Reopen folder** next time, at the same address only: opened from another address (or by double click), TABS does not know it, and any other application served from this same address could reach it. In Safari or Firefox, **Open a folder (read only)…** shows a folder without changing it.

**Try it with the example data** opens a demonstration in memory: nothing is saved, and reloading starts again. Its dates are always around today, and it starts as an administrator of the example.

A folder of ContractMgr2 can be opened too: TABS uses its people and settings and leaves its other files alone.

## Adding a task

Type it in the box above any list of tasks and press Enter: `Send the minutes !high #meeting ^Work due:tomorrow 14:00` (the words are explained in [Tasks](Tasks.md)). What TABS does not understand stays in the title, and it says so. **New task…** opens the form with every field.

## Today, Upcoming, Overdue, Tasks and Done

Tick the box beside a task to complete it; untick it to reopen it. A repeating task moves to its next date, and the message that confirms it offers **Undo**.

**Today** and **Upcoming** are grouped by date. **Show everyone's** adds the tasks of other people. **Tasks** lists every task with search, filters, sorting and groups.

**Open as** chooses what happens when you press a task's title: a page of its own, or a panel beside the list. The choice is kept in this browser.

## The board

**Board** has a column for each status. Drag a card to another column, or up and down in its own. The arrows on each card do the same with the keyboard or on a phone. A task put in **Done** is completed, and the message offers **Undo**.

## The calendar

**Calendar** shows a month or a week, with the week numbers (ISO 8601). Drag a task to another day, or use its arrows **‹ ›** to move it one day (in the month they appear when you point at the task or reach it with the keyboard). Press the number of a day to add a task due on it. **Today** comes back to the present.

The board and the calendar have the filters of the list. As they are in the address, a view can be kept as a bookmark.

## A task

Its page shows everything about it. There you can tick the lines of its checklist, and **Edit**, **Archive** or **Delete** it.

In the form:

- **Repeats:** write how often in **Every** and choose days, weeks, months or years. Leave it empty for a task that happens once.
- **Checklist:** one line each. **Add a line** gives another; a line left empty is removed.
- **Reminders:** so long before the due moment (the task needs a due date), or at a moment you choose. A row left empty is ignored. How they reach you is under [Alerts](#alerts).
- **Links:** `task:3 person:2 contract:12`. In **Notes**, `[[task:3]]` or `[[person:CSA|Carla]]` becomes a link.

## Lists, tags and people

**Tasks** → **Lists and tags** (also under **Settings**) shows the lists with their open tasks. The arrows change their order. A list with tasks in it cannot be deleted: archive it instead. The tags in use are listed below; a tag exists while a task has it.

**Settings** → **People** and **Titles** hold who tasks can be given to.

## Settings

An administrator changes the organisation's name and time zone, when a task with only a due date counts as due, how long before it to be reminded, and the role of each person. Others can read them.

## Problems

When a file of the folder has something wrong, the header shows how many problems there are; press it for the list, with the file, the place and the reason.

- An **error** means part of the file was not understood. TABS does not write that file until you correct it, so nothing in it is lost.
- A **warning** is a rule not followed, such as a start after the due date. The value is kept.
- A **copy** left by OneDrive, Dropbox or a similar program is not read: compare it with the original, move over what is missing, and remove it.

Files can be corrected in any text editor ([Data Format](Data%20Format.md)); the page reads them again when you come back to it.

## The header

The name TABS leads to Today. Beside it are the version and the name of your organisation, or of the folder. The entries are Today, Upcoming, Tasks, Board, Calendar and Settings. The selector at the right chooses a light theme, a dark theme or the system's.

The number beside **Today** is how many open tasks are overdue or due today: yours and those of nobody. It turns red when one is overdue.

## Alerts

The bell in the header leads to **Alerts**. The number beside it is how many reminders wait for you; the tab's title starts with it too.

- When a reminder comes due, a message shows in the page. To get it also while TABS is behind other windows, press **Allow notifications…** on that page.
- Each one that waits can be put off for **10 min**, **1 hour** or until **Tomorrow**, or dismissed. Completing the task removes it.
- With TABS closed, only a calendar file is certain to remind you: **Download** it there and import it into your calendar program.

[Alerts](Alerts.md) says which reminders you get and how punctual they are.

## Who am I?

Choose yourself at the right of the header. TABS then knows which tasks are yours, signs what you add and complete, and shows what your role allows: a viewer reads, an editor also changes tasks, an administrator also changes lists, people, roles and settings. In a folder that gives no roles, everyone is an administrator.

The choice is kept in this browser, for this folder. It is not a sign-in: whoever can write the folder can change its files.

## Several people, or several windows

- When you come back to the window, and every minute while you have it in view, TABS reads the folder again and shows what others changed. It waits while you are typing, dragging or have something not saved. More in [Shared Folder and Git](Shared%20Folder%20and%20Git.md).
- If someone changed a record while you were changing it, TABS asks before it saves. **Reload** shows the record as it is now, and **Put back what I typed** then puts your changes, and only those, over it. **Overwrite** keeps yours instead of theirs; it is not offered for lists, people and settings, which share one file.
- If a task changed since the page showed it, ticking, moving or deleting it does nothing: TABS says so and shows it as it is now, so that you can decide again.
- Leaving a form with something not saved asks first. The browser's Back button does not ask.

## Another folder

**Settings** has **Close this folder**, at the bottom, which goes back to the start page.

## Install it

Served by `npm start`, the browser's address bar offers to install TABS as an app with its own icon; after the first visit it opens without the server.
