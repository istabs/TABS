# SAST report, 2026-12-28, M9 row 6: fixes from the audit

**Scope:** the changes of the branch `fix/m9-audit` over version 1.1.1 with rows 1 to 5 of M9, and the whole application again with the audit's tools. What was found and what was done, by number, is in [M9 Audit](../M9%20Audit.md).

| Tool | Result |
|---|---|
| `npm test` (829 tests, 32 more than at the audit) | pass |
| New tests run on the code before the fixes | 28 failed, among them at least one for each finding fixed; the others were written later, for lines no test noticed |
| semgrep 1.190.0 (`--metrics=off`), the rule sets of the audit, over 70 files | 0 findings; every rule finished (7 did not at the audit) |
| 72 changes to the lines of the fixes, one at a time, the 13 test files that cover them run on each | 52 noticed at first. Of the other 20, 3 were lines that did nothing and were removed (or simplified); tests were added for the rest, and run again they are all noticed |
| The reviewers' scripts of the audit for findings 1 to 18, 20 and 21, on the fixed code | findings 1, 4 to 14, 16, 17, 20 and 21 no longer show, nor does 2 in the script that runs the shell. The script of 2 for the alerts alone, and that of 15, run without the shell, which is what now follows the other tab and says what could not be forgotten: those are covered by the tests of the shell and, for 2, by Chrome. The script of 18 still shows its last case (see the audit). 300 random sessions of the pages, 150 of them sending forms twice, end with nothing wrong (at the audit, 86 of 600 did not) |
| `strictdoc export` | exit 0, no warning; STO-0056 is new, no UID was removed |

**What the fixes add that matters for security:** a form never holds a folder other than the one it says (`listChoices`, `putBack`); what another tab attached or detached is known before anything is written (`follow`); titles of a detached folder are taken from the browser's storage directly, and the person is told when they could not be (`ALERTS.forget`). A key and a handle read from the browser's storage go through `restrictedOf`, as before; an alert that comes back with a notification is kept only when it names a folder that is attached and away.

**Not run:** gitleaks and trufflehog (not installed); the 269 changes of code of rows 1 to 5, which the audit ran on the code before these fixes; a separate reviewer over the fixes.
