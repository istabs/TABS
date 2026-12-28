# SAST report, 2026-12-28, M9 row 4: alerts of restricted folders

**Scope:** `app/js/alerts.js`, `alerts-device.js`, `domain/tasks/alerts-plan.js`, `domain/tasks/ics.js`, `repo.js` (`saveCalendar`), `services/tasks.js`, `ui/errors.js`, `ui/pages/alerts.js` and `tools/smoke.js`, on the branch `feat/m9-alerts`.

| Tool | Result |
|---|---|
| `npm test` (780 tests, 17 of them new) | pass |
| Random sessions over three folders (`tests/folders-random.test.js`, 3 new seeds, 300 sessions each) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on those 9 files | 0 findings |
| The protections of this row removed one at a time, in a copy (47 changes) | 46 make a test fail. The other changes nothing: after a read that failed, the storage refuses the write by itself |
| The same for the services, the workspace and the model (51 changes of rows 1, 2 and Gate C), since `services/tasks.js` and `repo.js` changed | each makes a test fail |
| `strictdoc export` | no error |

**Read by hand**

| Question | Answer |
|---|---|
| Do titles of a restricted folder stay on the device after it is detached? | Not in what the worker reads: the next snapshot has only what is attached (SEC-0006). A look that began before the detach could have written them again; it now checks before it writes, and a test holds one back to prove it. The memory of what was shown keeps ids and moments, no titles |
| And on the screen? | Its notifications close, also one that stands for several tasks. Where the system keeps a history of notifications, TABS can't reach it |
| Can a folder that is away lose what was dismissed or put off? | No: nothing is pruned meanwhile, of any folder. Tested over 60 days |
| Can the worker show a person the reminders of another? | Those carried over of a folder that is away go when the person, or whose reminders come, is chosen anew |
| Does the base's calendar go on telling of a task that moved to a restricted folder? | No: its entries are taken out (ALR-0014). If that fails the message says that the file still has it |
| Can a task's text make `ics.without` remove another task, or leave part of one? | No: a text never starts a line in the file. Tested with a title and notes that imitate the ends and the UID. A file cut short is left as it was, and so is one of another program |

**Open**

- A calendar program that already read the file, and the old versions the share keeps, still have the task (said in [Alerts](../Alerts.md)).
- While a folder is unavailable, its last known titles stay on this device for the worker. That is wanted: the reminders would not come otherwise. Detaching removes them.
- The tables of the page of alerts do not say which folder a task is of (row 5).

**Not run:** gitleaks and trufflehog. There was no separate reviewer for this row; the audit of row 6 covers it.
