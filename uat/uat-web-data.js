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
          expected: "A banner says it is a demonstration; Today says 10 tasks, 4 lists and 3 people and no problem shows in the header. Leaving returns to the start page or to your own folder." },
        { id: "WEB-STO-005", title: "A folder with files",
          steps: ["Copy the project's example folder to your computer", "Choose the copy as the data folder"],
          expected: "Today says 10 tasks, 4 lists and 3 people; no file of the copy has changed." },
        { id: "WEB-STO-006", title: "A file with an error",
          steps: ["In that copy, write the line bogus = 1 after schema = 1 in tasks/items/1.toml", "Copy people.toml as people (1).toml", "Reload the page and press the problems link in the header"],
          expected: "The header says 2 problems. The list names both files, says that bogus is not a field, and that people (1).toml looks like a copy of people.toml." },
        { id: "WEB-STO-007", title: "A folder of ContractMgr2",
          steps: ["Copy the example folder of ContractMgr2 to your computer", "Choose the copy as the data folder in TABS"],
          expected: "Today says 0 tasks, 0 lists and 3 people, and no problem shows in the header." },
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
          expected: "Each entry shows its placeholder with the milestone; #/nothing says Not found." },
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
    }
  ]
};
