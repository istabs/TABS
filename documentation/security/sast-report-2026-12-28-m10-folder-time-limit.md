# SAST report, 2026-12-28, M10 row 2: a restricted folder that does not answer

**Scope:** `app/js/workspace.js` and `app/js/main.js`, on the branch `feat/folder-time-limit`. Finding 19 of the [M9 Audit](../M9%20Audit.md), as the owner decided (STO-0057).

| Tool | Result |
|---|---|
| `npm test` (866 tests, 21 of them new) | pass |
| Random sessions over three folders where some answer late (`tests/folders-random.test.js`: 20 seeds with every `npm test`; 800 more run once on this code) | pass, after the correction below |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on those 2 files | 0 findings |
| The conditions of this row removed or changed one at a time, in a copy (26 changes) | 25 make a test fail (one by never ending). The other only lets go of a reading that is over, and changes nothing |
| `strictdoc export` | no error |

**Found by these tests, and corrected**

- What came late was used as it was. It can be old: a session showed files that could not be read at that moment, taken for the state of the folder after a refresh. The services read the folders again before they decide (is this person named by a task?), so a late answer is now read once more, in time, before the folder is available.

**Read by hand**

| Question | Answer |
|---|---|
| Can a late answer change what a page was drawn from, so that a tick or a save is applied over a change nobody saw? | No: a folder is read into a copy, which takes its place in a turn of the queue. The text, the files and the model stay as they were until then. Tested |
| Can a task be written in a folder that did not answer, or lost in a move? | No: both folders of a move, and the folder of a save, are refused while it is unavailable, before the first write. Tested |
| Can the calls to a dead share pile up? | No: one at a time, and one more for each press of **Try again** |
| Can the answer to a call given up replace what a later one read? | No: only the reading that is waited for is taken. Tested |
| Does a detached folder come back with a late answer, or its titles reach the worker? | No: the answer is of nothing that is attached. Tested for the model |
| Does a new text of the folder reach the page unescaped? | No: the new messages are fixed, with the label escaped as before |

**Open**

- A save, a move or the reading of the data folder that hangs still holds the page: a write that was given up might still be done. Said in the User Manual.
- A share that always takes more than 30 seconds stays unavailable, and can hold what is saved for up to 30 seconds every other minute. Detaching it ends that.
- When the computer wakes, a folder can be said not to answer for a minute or two.

**Not run:** gitleaks and trufflehog. There was no separate reviewer for this row.
