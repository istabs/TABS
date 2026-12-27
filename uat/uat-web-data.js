/*
 * UAT suite of the web interface, loaded by uat-checklist.html.
 * Test ids are stable and append-only: never rename or reuse one.
 */
window.UAT_DATA = {
  interface: "web",
  title: "TABS web",
  sections: [
    {
      id: "STO",
      title: "Data folder",
      tests: [
        { id: "WEB-STO-001", title: "Choose a data folder",
          steps: ["Run npm start and open http://localhost:8438 in Chrome or Edge", "Press Choose a folder and pick an empty folder, allowing the changes"],
          expected: "The menubar appears and shows the folder's name; the console shows no error and nothing refused by the security policy." },
        { id: "WEB-STO-002", title: "The last folder is offered again",
          steps: ["Choose a folder, close the browser and open the page again"],
          expected: "The folder opens by itself when the permission was kept, else Reopen folder offers it with its name." },
        { id: "WEB-STO-003", title: "A browser that cannot write a folder",
          steps: ["Open the page in Safari or Firefox", "Open a folder (read only)"],
          expected: "The page says editing needs Chrome or Edge, and a banner says the folder is open for reading only." },
        { id: "WEB-STO-004", title: "The demonstration",
          steps: ["On the start page, press Try it with the example data", "Press Leave the demonstration"],
          expected: "A banner says it is a demonstration; Today lists overdue tasks and tasks due today, and no problem shows in the header. Leaving returns to the start page or to your own folder." },
        { id: "WEB-STO-005", title: "A folder with files",
          steps: ["Copy the project's example folder to your computer", "Choose the copy as the data folder"],
          expected: "Tasks with Archived ticked lists 10 tasks, Lists and tags shows 4 lists and People 3; no file of the copy has changed." },
        { id: "WEB-STO-006", title: "A file with an error",
          steps: ["In that copy, write the line bogus = 1 after schema = 1 in tasks/items/1.toml", "Copy people.toml as people (1).toml", "Reload the page and press the problems link in the header"],
          expected: "The header says 2 problems. The list names both files, says that bogus is not a field, and that people (1).toml looks like a copy of people.toml." },
        { id: "WEB-STO-007", title: "A folder of ContractMgr2",
          steps: ["Copy the example folder of ContractMgr2 to your computer", "Choose the copy as the data folder in TABS"],
          expected: "Tasks says No tasks yet, People shows 3 and no problem shows in the header." },
        { id: "WEB-STO-008", title: "A file in another encoding",
          steps: ["In a copy of the example folder, open tasks/items/1.toml in a text editor, write ação in its title and save it with the encoding Windows 1252 or ISO 8859-1", "Choose that folder and press the problems link in the header", "Save the file again as UTF-8 and go back to the page"],
          expected: "The list says that tasks/items/1.toml is not UTF-8 text. After saving it as UTF-8 the problem is gone." },
        { id: "WEB-STO-009", title: "A change made elsewhere is shown",
          steps: ["Choose a copy of the example folder", "In a text editor, write a wrong day (2027-02-30) as the due date of tasks/items/5.toml and save", "Go back to the page", "Correct the day, save and go back again"],
          expected: "Without reloading, a notice says that the folder changed and the header shows 1 problem; after the correction it is gone." },
        { id: "WEB-STO-010", title: "Who am I?",
          steps: ["In a copy of the example folder, choose CSA, then JPM, then RMS in the header", "Reload the page"],
          expected: "The header says Administrator, Editor and Viewer in turn; the last choice is kept after reloading. No file of the folder has changed." }
      ]
    },
    {
      id: "UI",
      title: "Shell and installation",
      tests: [
        { id: "WEB-UI-001", title: "Theme and version",
          steps: ["Open the page", "Choose Dark, then Light, then System in the header and reload"],
          expected: "The version shows beside the name; the chosen theme applies at once and is kept after the reload." },
        { id: "WEB-UI-002", title: "Addresses",
          steps: ["With a folder open, open each entry of the menu, then type #/nothing"],
          expected: "Each entry shows its page; #/nothing says Not found." },
        { id: "WEB-UI-003", title: "Install and open offline",
          steps: ["Served by npm start, install the app from the address bar", "Stop the server and open the installed app"],
          expected: "The app has the TABS icon and opens to its start page without the server." },
        { id: "WEB-UI-004", title: "What there is to do now",
          steps: ["Open the demonstration", "Choose JPM, then nobody (Who am I?) in the header", "Point at the number beside Today"],
          expected: "The number beside Today is red, changes with the person, and its tip says how many tasks are overdue and how many are due today." },
        { id: "WEB-UI-005", title: "Close the folder",
          steps: ["With a folder open, open Settings and press Close this folder"],
          expected: "The start page shows, offering to reopen the folder by its name." },
        { id: "WEB-UI-006", title: "A narrow window",
          steps: ["Open the demonstration and make the window as narrow as a phone"],
          expected: "The menu wraps onto more lines and nothing scrolls sideways." }
      ]
    },
    {
      id: "TSK",
      title: "Tasks",
      tests: [
        { id: "WEB-TSK-001", title: "Add a task in one line",
          steps: ["Open the demonstration", "In the box of Today type: Call them !high #legal ^nowhere due:today, and press Enter"],
          expected: "The task shows under Today; the message says that ^nowhere was kept in the title, and why." },
        { id: "WEB-TSK-002", title: "Complete, undo and reopen",
          steps: ["In the demonstration, open Tasks and tick a repeating task (↻)", "Press Undo in the message", "Tick a task that does not repeat, then untick it"],
          expected: "The message names the next date and Undo brings the old one back; the other task is done and then open again." },
        { id: "WEB-TSK-003", title: "The form of a task",
          steps: ["Press New task, give a title, a due date, two lines of checklist and a reminder 2 hours before", "Save, then Edit, clear one line and save"],
          expected: "The task shows both lines and the reminder; after the second save one line is left." },
        { id: "WEB-TSK-004", title: "A refused form keeps what was typed",
          steps: ["Press New task, leave the title empty, write notes and add a reminder with no due date", "Press Save"],
          expected: "The title and the reminders say what is wrong, and everything typed is still there." },
        { id: "WEB-TSK-005", title: "Search, filter and group",
          steps: ["On Tasks, search for a word, choose a list, group by status", "Copy the address into a new tab of the demonstration", "Press Clear"],
          expected: "The new tab shows the same filters and result; Clear shows every task again." },
        { id: "WEB-TSK-006", title: "The side panel",
          steps: ["On Tasks choose Open as: Side panel and press a task", "Tick it in the panel"],
          expected: "The task opens beside the list; the tick changes both and the panel stays open." },
        { id: "WEB-TSK-007", title: "A viewer only reads",
          steps: ["In the demonstration choose a viewer (RMS) in Who am I?", "Open Tasks, a task, and type #/tasks/new in the address"],
          expected: "No box to add, no enabled tick and no Edit or Delete; the address of the form says it is not allowed." }
      ]
    },
    {
      id: "BRD",
      title: "Board and calendar",
      tests: [
        { id: "WEB-BRD-001", title: "Drag on the board",
          steps: ["In a copy of the example folder, open Board and drag a task to Doing, then to the top of that column", "Reload the page"],
          expected: "A line or a dashed frame shows where the task will land; the place is kept after reloading." },
        { id: "WEB-BRD-002", title: "The board with the keyboard",
          steps: ["On Board, reach the arrows of a card with Tab and press Enter on each"],
          expected: "The task moves one place or one column at a time and the keyboard stays on it; the arrows that lead nowhere are off." },
        { id: "WEB-BRD-003", title: "Done and Undo on the board",
          steps: ["Drag a repeating task (↻) to Done", "Press Undo in the message"],
          expected: "It goes back to To do on its next date, which the message names; Undo brings the old date back." },
        { id: "WEB-BRD-004", title: "A viewer on the board and the calendar",
          steps: ["In the demonstration choose RMS in Who am I?", "Try to drag a task on Board and on Calendar"],
          expected: "Nothing can be dragged and there are no arrows." },
        { id: "WEB-CAL-001", title: "Drag in the calendar",
          steps: ["In a copy of the example folder open Calendar, go to January 2027 and drag a task to another day", "Open the task"],
          expected: "The task shows on the new day and its due date is that day." },
        { id: "WEB-CAL-002", title: "Month, week and today",
          steps: ["On Calendar press ›, Week, ‹ and Today", "Filter by a list and copy the address into a new tab of the same folder"],
          expected: "Weeks start on Monday, today is marked, and the new tab shows the same days with the same filter." },
        { id: "WEB-CAL-003", title: "On a phone or a touch screen",
          steps: ["Open the demonstration on a touch screen, or make the window as narrow as a phone", "Open Board and Calendar and move a task with its arrows"],
          expected: "The columns are one below the other, the calendar lists the days that have tasks, and nothing scrolls sideways." },
        { id: "WEB-CAL-004", title: "Week numbers",
          steps: ["On Calendar go to January 2027", "Press Week, then ›", "Make the window as narrow as a phone and go back to Month"],
          expected: "The month shows 53, 1, 2, 3 and 4 beside its weeks; the week view names its number in the heading; on the narrow window each week that has tasks is headed by its number." }
      ]
    },
    {
      id: "LST",
      title: "Lists, people and settings",
      tests: [
        { id: "WEB-LST-001", title: "Lists",
          steps: ["In the demonstration add a list, move it up with the arrow, then try to delete a list that has tasks"],
          expected: "The order is kept; the list with tasks is not deleted and the message says what holds it." },
        { id: "WEB-LST-002", title: "People and titles",
          steps: ["In Settings open People, add a person with a title, then delete them"],
          expected: "They appear in the table and in the assignees of a task while they exist." },
        { id: "WEB-LST-003", title: "Settings",
          steps: ["As CSA change the organisation's name and the reminder before, then give RMS the role Editor"],
          expected: "The header shows the new name; choosing RMS in Who am I? now allows changing tasks." }
      ]
    }
  ]
};
