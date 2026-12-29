# SAST report, 2026-12-29, M11 row 3: the journal on the page

**Scope:** the branch `feat/journal-page`: `app/js/ui/pages/journal.js` (new), `task-form.js`, `task-views.js`, `app/js/ui/detail-panel.js`, `router.js`, `app/js/main.js`, `app/js/repo.js` (one condition), `index.html`, `app/css/tasks.css`. TSK-0021 and TSK-0022 are new. The new surface: texts other people wrote in a file of the folder are shown on a page for the first time.

| Tool | Result |
|---|---|
| `npm test` (973 tests, 20 of them new, in `tests/ui-journal.test.js`) | pass. Run beside the mutations below, 4 tests that measure time failed; alone, all pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`) on those files but the style sheet | 0 findings |
| 52 conditions of the new code changed or removed one at a time | 51 make a test fail, 11 of them only after their cases were added. The other changes nothing: another line does the same |
| `strictdoc export` | no error |

**Read by hand**

| Question | Answer |
|---|---|
| Can a text of a journal become markup or script? | No. Entries, names, values, reasons and problems all go through `` html`` ``, which escapes; tests draw hostile ones in each place, and the policy of the page allows no inline script. The links of an entry are made by the code of the notes, from a kind and a key, never from an address in the text |
| Can a value choose something by its name (`constructor`, `__proto__`)? | No: labels are looked up only among their own keys |
| Can it hold the page? | 50 rows are drawn, the rest when asked. A file over 5 MB is not read. A folder that does not answer leaves "Reading the journal…" in the section, and the rest of the page works |
| Can somebody change what they may not? | The page hides it and the service refuses it, for the entry as the folder has it. Roles are no access control: whoever can write the folder can edit the file |
| Is another entry deleted, or one that changed? | The service is given the entry as the person saw it, by the number of the reading it was drawn from; one that is not known any more is refused |
| Does anything of a restricted folder stay behind? | The last five readings are in the memory of the page, by repository, and are shown only for the task and the repository they were read from. Nothing is kept in the browser's storage |

Found and fixed: the reason why a change could not be told was dropped by the next reading of the folder, within a minute, and not by the next save as TSK-0018 says.

**Not run:** gitleaks and trufflehog. No separate reviewer: it is not in the plan of this row.
