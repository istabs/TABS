# SAST report, 2026-12-27, M4, second row: the pages

**Scope:** `ui/pages/task-views.js`, `task-lists.js`, `task-form.js`, `lists.js`, `people.js`, `settings.js`, `ui/table.js`, `app/css/tasks.css`, and the changes to `shell-pages.js`, `index.html` and `sw.js`. The pages draw what is in the folder, which other people and programs write, and turn forms into calls of the services.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy; every script parses) | pass |
| `tests/ui-tasks.test.js`, `ui-records.test.js`: none and many, each role, read only, a refused form, a change made elsewhere, hostile text | pass |
| Each guard switched off in turn, in a copy (29 changes) | 27 make a test fail. The other 2 repeat a check the service makes itself (tags sent as one text; a change of roles with nothing in it) |
| `strictdoc export` | no error |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in this milestone; the audit of M8 covers the pages |

**Checked by those tests**

- SEC-0004: titles, notes, tags, lists, people, titles of people, the organisation and the folder name are shown as text. A link in the notes is built from a record found in the model; the text of the file never becomes an address or markup.
- UI-0036: a viewer and a folder open for reading only are offered nothing that writes, and the address of a form says it is not allowed. The services check the role again.
- STO-0040: an assignee, list or title that does not exist, and a reminder with seconds, survive a save that does not change them.
- STO-0045: a task or a list changed elsewhere, even when read again while the form was open, is not written over without asking.

**Known limits:** roles are not access control. A form of a task whose checklist line was removed elsewhere drops, after "Put back what I typed", what was typed in that line.
