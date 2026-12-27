# Training

Two modules so far; more arrive with the pages of the application.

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

1. Copy the project's `example` folder to your computer and choose the copy in TABS. Today says 10 tasks, 4 lists and 3 people.
2. Open `tasks/items/5.toml` in the text editor and find its title, its due day and how it repeats, with [Data Format](Data%20Format.md) beside you.
3. Change `due = 2027-01-02` to `due = 2027-02-30`, save, and go back to the page: it reads the folder again by itself. Open the problems from the header.
4. Correct the day, change `every = 10` to `every = 0`, save and go back to the page.
5. Put `every = 10` back, save and go back to the page.

**Expected result:** step 3 reports a day that is not in the calendar and Today counts 9 tasks; step 4 reports `repeat.every` and counts 10; after step 5 the header shows no problem.
