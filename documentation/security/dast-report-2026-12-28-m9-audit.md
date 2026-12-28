# DAST report, 2026-12-28, M9 row 6: audit of the restricted folders

**Environment (what was really tested):** version 1.1.1 with rows 1 to 5 of M9 merged (commit `dacf2fa`), unchanged. `NO_OPEN=1 node serve.js 8797` on this computer, with headless Google Chrome. The data folder and the restricted folders were directories of the browser's own file system (OPFS), which need no permission question. The published site was not visited: M9 is not published. The findings are in [M9 Audit](../M9%20Audit.md), by number.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider and AJAX spider, 74 addresses), on the local server | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 28 places), accepted as in M0 |
| `npm run smoke`, with the restricted folders of rows 3 to 5 | all well, no console error and nothing refused by the policy |
| A restricted folder whose every text is hostile (the folder named `<img src=x onerror="window.pwn=1">`, list names, titles, tags, notes, checklist lines, and a copy of a task that differs), in Chrome: 22 addresses with their ids, each as a page and in the side panel; the questions of attach, detach and move; the banners; Settings; Problems | nothing ran, no element or attribute injected, nothing refused by the policy, no error; the texts are shown as text |
| A session through the real controls with a restricted folder attached: the task form, the form of a list, quick add, a move each way, a tick and Undo, the board, the calendar, tags and links, the calendars saved, another person, Settings, People; then every file of the base searched | no id, title or list of the restricted folder in any file of the base; a link from the base to a restricted task is refused |
| The same session, after Detach: `localStorage`, `sessionStorage` and IndexedDB of the tab | nothing of the folder left |
| Finding 1 through the real controls: a new task in Board, the folder removed, Save twice | reproduced: the box shows "No list" of the data folder, the text beside it names Board, the second Save writes the title in the base |
| Finding 2 (a), two tabs on one data folder: Detach in tab 1, then a task added in tab 2 | reproduced: the snapshot kept for the worker has the restricted title again; tab 2 shows the folder until reloaded |
| Finding 2 (b), two tabs: tab 2 opened before Board is attached in tab 1, then a quick add with `^` and a list of Board in each | reproduced: tab 1 keeps it in Board; tab 2 writes the whole text in the base |
| 5 000 tasks, the time to open | 0.86 s in one folder, 0.81 s over three (a first measure of 1.98 s and 5.69 s was taken while other programs ran, and is not the result) |

No active scan was run: the server only serves static files.

**Not tested:** the folder chooser and the browser's permission question (WEB-STO-012); a real disk, a network drive, OneDrive, Dropbox or SharePoint; a share that is read only, and so the name of the error Chrome gives for it (note 22; WEB-STO-015, WEB-STO-021); a real click on a notification and the worker woken by the browser with a restricted folder (WEB-ALR-010 to WEB-ALR-014); findings 3 to 21 in a browser (they were run in Node); Edge; Windows; a phone; a screen reader; the published site.
