# SAST report, 2026-12-27, M4, first row: the shell

**Scope:** `app/js/main.js`, `ui/errors.js`, `ui/pages/shell-pages.js`, `domain/tasks/demo-dates.js`, and the changes to `toast.js`, `ui/forms.js`, `domain/tasks/status.js`, `index.html` and `shell.css`. The shell draws what is in the folder, which other people and programs write, and decides which action a click runs.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy; every script parses) | pass |
| `tests/main-shell.test.js`, `ui-errors.test.js`, `ui-pages.test.js`, `ui-forms.test.js`: each role, read only, a refused form, a change made elsewhere, hostile text | pass |
| Each guard switched off in turn, in a copy (56 changes) | 52 make a test fail. The other 4 replace a look-up of own names by a plain one: names such as `constructor` then reach a function that does nothing here. The strict look-up is kept |
| `strictdoc export` | no error |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in this milestone; the audit of M8 covers the pages with the shell |

**Checked by those tests**

- SEC-0003, SEC-0004: the organisation, the folder, people, titles of tasks, problems and the messages of errors are shown as text. A link in a refusal is built from a record of the model, never from its text.
- SEC-0003: a click runs only an action the page or the shell declares; no name comes from the folder.
- STO-0004, STO-0007: nobody chosen, a viewer, or a folder open for reading only gives no right to change anything; the services check the role again.
- STO-0006, STO-0044, STO-0045: "Overwrite" is offered and done only when the conflict allows it; a form keeps the text it was first drawn from through a refusal, a refresh and a second refusal.
- UI-0014, UI-0019: an address that is no route, or an id that is not one, is "Not found"; remembered addresses must be routes.
- UI-0033: what a toast offers is a function kept by the page, found by a number, used once, and dropped when the folder is closed.

**Known limits:** the browser's Back and Forward leave a form without asking (UI-0032 says so). "Who am I?" is not a sign-in.
