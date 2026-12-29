# Training

Nine modules. Modules 1 to 3 are for everyone who will use TABS; the others as the role needs.

| Module | For | Time |
|---|---|---|
| 1 Open and install | everyone | 10 minutes |
| 2 The files of a folder | who looks after the folder | 20 minutes |
| 3 Plan a week of work | everyone | 20 minutes |
| 4 The board and the calendar | everyone | 15 minutes |
| 5 Be reminded | everyone | 15 minutes |
| 6 People, roles and links | administrators | 20 minutes |
| 7 Work together | teams sharing a folder | 20 minutes |
| 8 Restricted folders | who keeps what only some may see | 20 minutes |
| 9 The journal of a task | everyone | 15 minutes |

## Module 1: Open and install

**Objective:** open TABS with a data folder and install it.

**For:** anyone who will use it. **Needs:** Chrome or Edge on a computer.

1. Run `npm start` and open http://localhost:8438.
2. Create an empty folder and choose it with **Choose a folder…**.
3. Install the application from the address bar, close the browser and open the installed app.

**Expected result:** the app opens on the same folder, or offers **Reopen folder** with its name.

## Module 2: The files of a folder, and what happens to a wrong one

**Objective:** read a task's file, break it and correct it.

**For:** whoever looks after the shared folder. **Needs:** module 1 and a text editor.

1. Copy the project's `example` folder to your computer and choose the copy in TABS. **Tasks**, with **Archived** ticked and **Filter** pressed, says 10 tasks.
2. Open `tasks/items/5.toml` in the text editor and find its title, its due day and how it repeats, with [Data Format](Data%20Format.md) beside you.
3. Change `due = 2027-01-02` to `due = 2027-02-30`, save, and go back to the page: it reads the folder again by itself. Open the problems from the header.
4. Correct the day, change `every = 10` to `every = 0`, save and go back to the page.
5. Put `every = 10` back, save and go back to the page.

**Expected result:** step 3 reports a day that is not in the calendar and the Tasks page (Archived ticked) counts 9 tasks; step 4 reports `repeat.every` and counts 10; after step 5 the header shows no problem.

## Module 3: Plan a week of work

**Objective:** add tasks, repeat one, complete and undo, and find them again.

**For:** anyone who will use it. **Needs:** module 1; the demonstration is enough.

1. Press **Try it with the example data** and choose a person in **Who am I?**
2. In the box of Today, type `Call the supplier !high #legal due:tomorrow 10:00` and press Enter. Find it under **Upcoming**.
3. Open it, press **Edit**, set **Every** 1 weeks, add two lines to the checklist and save.
4. Tick the task. Read the message, then press **Undo**.
5. Under **Tasks**, choose the tag `#legal` and group by list.
6. Under **Lists and tags**, add a list and move it to the top.

**Expected result:** step 4 names the next date and Undo brings back the old one; step 5 shows only tasks with that tag; step 6 keeps the new order.

## Module 4: The board and the calendar

**Objective:** plan by status and by date.

**For:** anyone who will use it. **Needs:** module 3; the demonstration is enough.

1. Open **Board** and drag a task from *To do* to *Doing*, then to the top of its column.
2. With the Tab key, reach the arrows of another card and move it with Enter.
3. Drag a task to *Done*, read the message and press **Undo**.
4. Open **Calendar** and drag a task to another day. Open the task: its due date changed.
5. Press **Week**, then the number of a day, and add a task due on it.

**Expected result:** each move stays after reloading a real folder (the demonstration starts again); in step 2 the keyboard stays on the card moved.

## Module 5: Be reminded

**Objective:** get a reminder with TABS out of sight, and with it closed.

**For:** anyone who will use it. **Needs:** module 3, TABS opened from an address (`npm start` or a site), and a calendar program.

1. Press the bell, then **Allow notifications…**, accept, and press **Show a test notification**.
2. Add a task with a reminder two minutes from now, and put another window over TABS.
3. When the notification comes, press **Snooze**. Go back to TABS and find the task under **Coming**.
4. Add a task with a reminder a minute from now and stay on the page. When the message shows, go to **Alerts** and **Dismiss** it.
5. Under **Calendar file** press **Download** and open the file with your calendar program.

**Expected result:** the notification of step 2 has the title of the task; in step 3 the bell has no number and the task is put off by ten minutes; the calendar of step 5 has the open tasks with a due date.

## Module 6: People, roles and links

**Objective:** say who can do what, assign work and link records.

**For:** whoever administers a folder. **Needs:** module 3; the demonstration is enough. It starts as an administrator.

1. In **Settings** → **Titles**, add a title; in **People**, add a person with a **Ref** `ZZZ` and that title.
2. In **Settings**, under **Roles**, give the new person *Viewer* and press **Save roles**.
3. Choose the new person in **Who am I?** and open **Tasks** and a task.
4. Choose an administrator again. Under **Roles**, try to make that only administrator a *Viewer*.
5. Open a task, press **Edit**, write `[[person:ZZZ|the new colleague]]` in **Notes** and `task:3` in **Links**, save and follow both links.
6. Under **People**, press the person's reference and then **Delete**.

**Expected result:** step 3 shows no box to add a task, no Edit and no Delete; step 4 is refused (a folder keeps an administrator); step 5 opens the person and the task; step 6 is refused and says what holds the person.

## Module 7: Work together

**Objective:** see what happens when two people change the same folder.

**For:** a team sharing a folder. **Needs:** module 3, a copy of the `example` folder, two windows of TABS and a text editor.

1. Open the copy in two windows. Change a task's title in one; watch the other, without clicking it, for a minute.
2. In the first window, open a task and press **Edit**; in the second, change the same task and save. Now save in the first.
3. Press **Reload**, then **Put back what I typed**, and save.
4. In the text editor, add a line `<<<<<<< HEAD` and a line `>>>>>>> other` inside the notes of one task file, save, and open the problems.
5. Remove the two lines and save.

**Expected result:** step 1 shows the new title and says the folder changed; step 2 asks before writing; step 3 keeps the other person's change and yours; step 4 leaves that task out and names the file and the line; after step 5 it is back.

See [Shared Folder and Git](Shared%20Folder%20and%20Git.md).

## Module 8: Restricted folders

**Objective:** attach a restricted folder, keep a task in it, move one and detach it.

**For:** whoever keeps what only some people may see. **Needs:** module 3, Chrome or Edge, copies of the `example` and `example-restricted` folders in two places.

1. Open the copy of `example` and choose an administrator in **Who am I?** In **Settings** → **Restricted folders**, attach the copy of `example-restricted`.
2. Open **Tasks** and filter by that folder. Open **Lists and tags**.
3. Press **New task…**, choose a list of the restricted folder, read what the form says below it, and save. Search the files of the `example` copy for the title.
4. Open a task of the data folder that no other task links to, **Edit**, choose a list of the restricted folder and save. Read the question, press **Move**, and look for its file in both folders.
5. In the box of Today, type `Test ^Nowhere` and press Enter.
6. Rename the restricted folder in the file manager and go back to TABS. Give it its name again and press **Try again**.
7. In **Settings**, press **Detach…** and confirm.

**Expected result:** step 2 shows the folder's name beside its tasks and its lists apart; step 3 says **Kept in** that folder and no file of the data folder has the title; step 4 leaves the file only in the restricted folder; step 5 adds nothing and says why; step 6 shows a notice that the folder can't be used, then removes it; step 7 shows none of its tasks and changes no file.

See [Restricted folders](User%20Manual.md#restricted-folders).

## Module 9: The journal of a task

**Objective:** see what happened to a task, write in its journal and know what it is not.

**For:** anyone who will use it. **Needs:** module 3; the demonstration is enough. For steps 5 and 6, module 8.

1. Open a task, press **Edit**, change the due date, the assignee and the list, and save. Read the journal below the notes.
2. Write an entry with `[[person:CSA]]` in it and press **Add**. Follow the link.
3. Correct your entry with **Edit**, save, and look for the word "edited". Press **Written only**, then **All**.
4. Choose an editor who did not write the entry in **Who am I?** and open the task: look for **Edit** and **Delete** on it. Choose an administrator and look again.
5. With the example folders of module 8, take a task of the restricted folder that has a journal, **Edit** it and choose a list of the data folder. Read the question and press **Move without the journal**.
6. Search the files of the data folder for a word that was in that journal.

**Expected result:** step 1 shows one entry with three lines; step 3 says it was edited; in step 4 the editor has no buttons and the administrator has; step 5 leaves in the journal only that the task came from another folder; step 6 finds nothing.

See [The journal of a task](User%20Manual.md#the-journal-of-a-task).
