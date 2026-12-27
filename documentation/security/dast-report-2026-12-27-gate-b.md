# DAST report, 2026-12-27, Gate B: the write side

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8792` on this computer, on the code as committed.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 33 places) |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files; STO-0009) | passes |
| Headless Chrome, the services on a real folder of the browser's private file system | a task changed elsewhere is asked about and overwritten when forced; a form drawn before the folder was read again is asked about when it gives back its text, and saved without a question when it does not; changed into another encoding it is not written, forced or not, and keeps its bytes; the lists changed elsewhere are not written over, forced or not, and a reload keeps the list added meanwhile; with `People.toml` there, nothing is saved to `people.toml`. No console error or policy refusal |
| The same with 1 000 tasks | a move that gives positions to 10 neighbours, the folder read again first: 0.14 s, and a neighbour changed elsewhere kept its change; the next move 3 ms |
| The repository on this computer's disk (APFS, which ignores capitals), through Node's file access | before the fix "Overwrite" replaced the two people of `People.toml`; after it the save is refused, forced or not, the file is as it was, and the save works once the file is renamed |
| Two tabs and a synchronisation client at random, in memory: 10 800 sessions, a million actions | no write over a text its writer had not read, no form saved over a text it was not drawn from (4 800 sessions; with the text not given back, 64 of 600 sessions did), no file left that is not read whole, no error but the two kinds promised. 28 sessions ended with a task in a list, or assigned to a person, deleted by the other tab in the same instant ([Gate B Review](../Gate%20B%20Review.md), "Looked at and kept") |
| A move on the board stopped after each of its writes: 8 638 cases | the tasks nobody moved keep their order in every one; a move that completes puts the task where it was dropped |

The informational alert is accepted, as in M0. No active scan was run: the server only serves static files. Not tested: a folder chosen by hand in the browser (it needs a click), the capitals case through the browser's own file access, a network drive. No page uses the services yet (M4).
