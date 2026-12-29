# SAST report, 2026-12-29, M11: who corrected an entry of a journal

**Scope:** `app/js/toml-io.js` (two fields of an entry: `edited_by`, `edited_by_name`) and `app/js/services/journal.js` (`edit_entry` writes them), on the branch `feat/journal-edited-by`. Decided by the owner on 2026-12-29: an administrator may correct the entry of another person, and the entry said when and not by whom. TSK-0016 and TSK-0019 amended. No page shows a journal yet.

| Tool | Result |
|---|---|
| `npm test` (934 tests, 1 of them new; 4 changed) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`) on those 2 files | 0 findings |
| The four new conditions changed one at a time | each makes a test fail |
| `strictdoc export` | no error |

**Read by hand**

| Question | Answer |
|---|---|
| Can a correction name somebody else? | Not in the application: the name is that of who acts, as for the author. Who did not say who they are, or is no longer among the people, is nobody, and the name of who corrected it before is not left there |
| Is the new text shown anywhere? | Not yet. Row 3 must escape `edited_by_name` as it does `by_name`: it is read from the folder, at most 200 characters, a warning over that |
| An entry corrected before this change | Read without a problem, with nobody as who corrected it. The format was not published: only this computer has such files |
| Is it a proof? | No, as the rest of a journal: whoever can write the folder can edit the file |

**Not run:** gitleaks and trufflehog. No DAST: nothing that a browser reaches changed, as no page corrects an entry yet; the last one is `dast-report-2026-12-29-m11-journal-services.md`.
