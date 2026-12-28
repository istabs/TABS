# DAST report, 2026-12-28, M10 row 1: alerts inside the lead time and with the page hidden

**Environment (what was really tested):** the branch `feat/hidden-page-reads` with `fix/remind-inside-lead-time` merged, served by `serve.js` on this computer, in headless Google Chrome.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider: 71 addresses; AJAX spider: 2 361) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 28 places), accepted as in M0 |
| `npm run smoke`, extended: a task completed elsewhere while the page is hidden | all well: its notification closes, nothing is said to nobody, and the change is said once when the page is seen. No console error and nothing refused by the policy |
| With the real clock and real directory handles (the browser's own file system in place of the folder chooser): two tasks with a reminder 85 seconds ahead, the page put behind another tab, then one task completed and another added in the files | the page, still hidden, read both changes within its minute; there were notifications of the task still open and of the one added, and none of the one completed; said once when seen |

No active scan was run: the server only serves static files. The third probe was a script of its own, not kept in the project.

**Not tested, to be done by hand:** a page hidden for longer than some minutes, when the browser slows its clock, freezes or discards the tab; the computer put to sleep; a real shared or synchronised folder and two computers (WEB-ALR-017); a real click on a notification; Edge; Windows. The reminder at the due moment of a task added late (WEB-ALR-016) was tried in the tests, not in the browser.
