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
          expected: "The page says editing needs Chrome or Edge, and a banner says the folder is open for reading only." }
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
          expected: "The app has the TABS icon and opens to its start page without the server." }
      ]
    }
  ]
};
