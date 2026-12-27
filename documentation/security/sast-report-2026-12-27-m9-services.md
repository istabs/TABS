# SAST report, 2026-12-27, M9 row 2: the services over several folders

**Scope:** `app/js/services/` (`common`, `tasks`, `lists`, `people`, `alerts`), `app/js/domain/tasks/quick-add.js`, `move` in `app/js/workspace.js` and `fileOf` in `app/js/model.js`, on the branch `feat/m9-services` over version 1.1.1. The page still opens one folder, so what is new for several can't be reached by a person yet.

| Tool | Result |
|---|---|
| `npm test` (709 tests, 28 of them new) | pass |
| semgrep 1.190.0 (`--metrics=off`; `p/javascript`, `p/security-audit`, `p/owasp-top-ten`: 88 rules) on those files | 0 findings |
| 47 protections of those files removed one at a time | 37 made a test fail at first. Of the other ten, one was code that did nothing and was removed; tests were written for nine. Repeated, all 47 make a test fail |
| `strictdoc export` | no error |

**Checked, by requirement**

- SEC-0008: every action of every service was run on a base and a restricted folder, those that must be refused too, and after each one every file of the base was searched for the ids, titles, lists, tag spelling and name of the restricted folder. None was found.
- TSK-0013: a move, in both directions, was cut at each operation of the storage, before and after its effect, once and from then on. The task was always whole in at least one folder. When both copies stay, the answer is `partial` and the model reports the second one.
- TSK-0013: moving needs an administrator or an editor, two folders that can be written, the text the person saw, and the agreement to that very folder. An agreement to another folder is not taken.
- TSK-0014: a list that is unknown, in two folders or given twice adds nothing while a restricted folder is attached, also one that is unavailable.
- LNK-0005: a link to another restricted folder is refused when given and when the task moves, after reading the folders again.
- PPL-0003, LST-0004, ALR-0013: each has tests of its refusals.

**Found and corrected in this row**

- A tag typed in the base took the spelling that only restricted tasks used. It now takes that of the base or of the task's own folder.
- The message of a move that could not finish said the same thing twice.

**For Gate C to judge**

- The positions of base tasks are worked out on the joint board. A gap or an order in them may let somebody guess that tasks they can't see exist, but not what they are.
- A title, notes or a tag typed in a task of the base is the person's own text and is not looked at. In quick add, only a word that begins with `^` is taken for a list.
- Decided by the owner: the copy a stopped move left in the base is shown and can be changed while the restricted folder is unavailable.

**Not run:** a review by a separate reviewer (Gate C); gitleaks and trufflehog.
