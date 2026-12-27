# User Manual

This version opens and reads a data folder and reports what is wrong in it. The pages that show and change tasks are still placeholders.

## Start

Open the application and press **Choose a folder…** (Chrome or Edge ask to allow the changes). The browser remembers the folder and offers **Reopen folder** next time. In Safari or Firefox, **Open a folder (read only)…** shows a folder without changing it.

**Try it with the example data** opens a demonstration in memory: nothing is saved, and reloading starts again.

Today says how many tasks, lists and people the folder holds. A folder of ContractMgr2 can be opened too: TABS uses its people and settings and leaves its other files alone.

## Problems

When a file of the folder has something wrong, the header shows how many problems there are; press it for the list, with the file, the place and the reason.

- An **error** means part of the file was not understood. TABS does not write that file until you correct it, so nothing in it is lost.
- A **warning** is a rule not followed, such as a start after the due date. The value is kept.
- A **copy** left by OneDrive, Dropbox or a similar program is not read: compare it with the original, move over what is missing, and remove it.

Files can be corrected in any text editor ([Data Format](Data%20Format.md)); then reload the page.

## The header

The name TABS leads to Today. Beside it is the version. The entries are Today, Upcoming, Tasks, Board, Calendar and Settings. The selector at the right chooses a light theme, a dark theme or the system's.

## Install it

Served by `npm start`, the browser's address bar offers to install TABS as an app with its own icon; after the first visit it opens without the server.

Tasks, lists, the board, the calendar and the alerts arrive with the next milestones.
