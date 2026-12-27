# User Manual

This version opens and reads a data folder, says how much there is to do now and reports what is wrong in the folder. The pages that show and change tasks are still placeholders.

## Start

Open the application and press **Choose a folder…** (Chrome or Edge ask to allow the changes). The browser remembers the folder and offers **Reopen folder** next time. In Safari or Firefox, **Open a folder (read only)…** shows a folder without changing it.

**Try it with the example data** opens a demonstration in memory: nothing is saved, and reloading starts again. Its dates are always around today, and it starts as an administrator of the example.

Today says how many tasks, lists and people the folder holds. A folder of ContractMgr2 can be opened too: TABS uses its people and settings and leaves its other files alone.

## Problems

When a file of the folder has something wrong, the header shows how many problems there are; press it for the list, with the file, the place and the reason.

- An **error** means part of the file was not understood. TABS does not write that file until you correct it, so nothing in it is lost.
- A **warning** is a rule not followed, such as a start after the due date. The value is kept.
- A **copy** left by OneDrive, Dropbox or a similar program is not read: compare it with the original, move over what is missing, and remove it.

Files can be corrected in any text editor ([Data Format](Data%20Format.md)); the page reads them again when you come back to it.

## The header

The name TABS leads to Today. Beside it are the version and the name of your organisation, or of the folder. The entries are Today, Upcoming, Tasks, Board, Calendar and Settings. The selector at the right chooses a light theme, a dark theme or the system's.

The number beside **Today** is how many open tasks are overdue or due today: yours and those of nobody. It turns red when one is overdue.

## Who am I?

Choose yourself at the right of the header. TABS then knows which tasks are yours, signs what you add and complete, and shows what your role allows: a viewer reads, an editor also changes tasks, an administrator also changes lists, people, roles and settings. In a folder that gives no roles, everyone is an administrator.

The choice is kept in this browser, for this folder. It is not a sign-in: whoever can write the folder can change its files.

## Several people, or several windows

- When you come back to the window, TABS reads the folder again and shows what others changed. It waits while a form has something you have not saved.
- If someone changed a record while you were changing it, TABS asks before it saves. **Reload** shows the record as it is now, and **Put back what I typed** then puts your changes, and only those, over it. **Overwrite** keeps yours instead of theirs; it is not offered for lists, people and settings, which share one file.
- Leaving a form with something not saved asks first. The browser's Back button does not ask.

## Another folder

**Settings** has **Close this folder**, which goes back to the start page.

## Install it

Served by `npm start`, the browser's address bar offers to install TABS as an app with its own icon; after the first visit it opens without the server.

Tasks, lists, the board, the calendar and the alerts arrive with the next milestones.
