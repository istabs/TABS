# DAST report, 2026-12-28, M9 row 4: alerts of restricted folders

**Environment (what was really tested):** the branch `feat/m9-alerts`, served by `serve.js` on this computer, in headless Google Chrome. The folders are real directory handles of the browser's own file system, given to the page in place of the folder chooser; they need no permission question.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 29 places), accepted as in M0 |
| `npm run smoke`, extended with the rows below | all well, no console error and nothing refused by the policy |
| The page of alerts with a restricted folder attached | offers the calendar of each of the two folders |
| The base's calendar saved, then a task of it moved to the restricted folder | the task is no longer in `tasks/calendar.ics` of the base, which has one entry less |
| A restricted task with a reminder in one hour, notifications allowed | its title is in what IndexedDB keeps for the worker |
| The restricted folder deleted, and the page opened again without it | the title is still there |
| The folder detached | the title is gone from it |

No active scan was run: the server only serves static files.

**Not tested, to be done by hand:** a real notification of a restricted task, and the worker woken by the browser with the application closed (WEB-ALR-010 to WEB-ALR-012); the number on the icon of the installed application; a calendar program that reads the file (WEB-ALR-013, WEB-ALR-014); a shared or synchronised folder; Edge; Windows. As in row 3, the permission question and a read-only share (WEB-STO-012, WEB-STO-015).
