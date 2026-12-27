# Training

Four modules so far; the alerts bring another.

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
