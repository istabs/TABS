# SAST report, 2026-12-28, M10 row 1: alerts inside the lead time and with the page hidden

**Scope:** `app/js/domain/tasks/alerts-plan.js` (branch `fix/remind-inside-lead-time`), `app/js/main.js` and `tools/smoke.js` (branch `feat/hidden-page-reads`). Findings 12 and 11 of the [M8 Audit](../M8%20Audit.md), as the owner decided.

| Tool | Result |
|---|---|
| `npm test` (845 tests, 12 more than before the row) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on those 3 files | 0 findings |
| The conditions of this row removed or changed one at a time, in a copy (13 changes) | 12 make a test fail, two of them only after a test was added for it. The other changes nothing: a task without a due date is already left out by the comparison that follows |
| `strictdoc export` | no error |

**Read by hand**

| Question | Answer |
|---|---|
| Does a hidden page write anything in the folder? | No: the reading of each minute only reads. The device's own memory of alerts is written as before |
| Can the reading while hidden lose what was typed? | No: with a form not saved it does not read; with the keyboard left in a box it reads and does not draw. Both tested |
| Does it ask the browser for a permission with nobody there? | No: it uses the handle already allowed. If the browser took the permission back, the reading fails and that is said once |
| Can messages of one folder be said over another? | No: what waits to be said is kept with its folder. Tested |
| Can a text of the folder reach the page unescaped by the new messages? | No: they are fixed texts, through `say` as before |
| Can the new reminder come twice, or for a task that is done or of another person? | No: it has the same key as a reminder at the due moment and passes the same filters. Tested |

**Open**

- After the update, a task still open that was added inside its lead time and is already past its due moment reminds once; more than three at once are one message, as always.
- After the computer slept, the first look can come before the reading: a reminder of a task completed meanwhile may show, and closes once the folder is read. Said in [Alerts](../Alerts.md).
- Each hidden page reads the folder once a minute: on a shared folder with many people that is more reading than before.

**Not run:** gitleaks and trufflehog. There was no separate reviewer for this row.
