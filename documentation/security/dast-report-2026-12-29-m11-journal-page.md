# DAST report, 2026-12-29, M11 row 3: the journal on the page

**Environment (what was really tested):** the branch `feat/journal-page`, served by `serve.js` on this computer, in headless Google Chrome.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (AJAX spider: 2 188 addresses) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments), accepted as in M0 |
| `npm run smoke`, 83 checks | all well, no console error and nothing refused by the policy |

New in the smoke run, with real clicks and keys: an entry with markup in it, which stays text; its correction and deletion; a draft that stays while the task is changed, on the page and in the side panel, and is asked about before it is lost; a journal that can't be written, said and then written; and, in real folders of the browser's own file system, a task moved out of a restricted folder without its journal (its words are not in the data folder), with it, and not at all. The smoke run now fails, and no longer waits for ever, when the browser asks before leaving a page.

No active scan was run: the server only serves static files.

**Not tested:** a folder of the disk chosen by a person; a journal held by another program in a shared folder; a real synchronisation client and two computers; Edge and Windows. These are for the UAT (row 4).
