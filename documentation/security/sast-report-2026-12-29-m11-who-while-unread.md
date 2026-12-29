# SAST report, 2026-12-29, M11: who made or completed a task while the people can't be read

**Scope:** `app/js/services/journal.js` (`acting`, taken out of `who`) and `app/js/services/tasks.js` (`created_by`, `done_by` and `by` of a completion use it), on the branch `fix/who-while-people-unread`. Decided by the owner after [Gate D](../Gate%20D%20Review.md). TSK-0010 and TSK-0011 amended.

| Tool | Result |
|---|---|
| `npm test` (953 tests, 1 of them new) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`) on those 2 files | 0 findings |
| `strictdoc export` | no error |

**Read by hand**

| Question | Answer |
|---|---|
| Can a task name somebody who did not act? | The name is that of who the page says acts, as when the people are read. It is taken without them only when it is an id and `people.toml` was not understood or could not be read. "Who am I?" is a choice, not a sign-in |
| What if that person was deleted meanwhile? | The task names an id that is nobody's, as when a person is deleted later: no warning, "(not found)" where it is shown |
| Does it give anybody a right? | No: whose entry it is to correct is still asked of the people (`may_change`), and the role is not looked at here |

**Not run:** gitleaks and trufflehog. No DAST for this change alone: the row that follows it, the page, has one.
