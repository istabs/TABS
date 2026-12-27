# SAST report, 2026-12-27, M3: services

**Scope:** `app/js/services/*.js` (the only code that writes the folder), and the changes to `app/js/repo.js` and `app/js/model.js`. They take values typed by a person and records that other people and programs write.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy; every script parses) | pass |
| `tests/services-*.test.js`: each role, each refused value, a failed write, a change made elsewhere, hostile text | pass |
| Each refusal switched off in turn, in a copy (96 changes) | 94 make a test fail. The other 2 are the role check of `quick_add`, which `save_task` repeats |
| `strictdoc export` | no error |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in this milestone; the write side is reviewed at Gate B |

**Checked by those tests**

- STO-0007: every function refuses a viewer, a person with no role, no person at all, and roles such as `Admin` or `constructor`, and writes nothing. This keeps the pages honest; it is not access control, as whoever can write the folder can write everything.
- TSK-0010: only the form's own fields are read; whatever a service saves is read back without a problem, null characters, half surrogates, TOML syntax and unusual line breaks included.
- LNK-0001: a new link must be `kind:id` of a known kind, so `javascript:` is refused. One already in the file is kept, and must never be shown as an address (M4).
- STO-0021, STO-0022, STO-0030: nothing that is used, or may be used by a file not understood, is deleted.
- STO-0042: no save goes into a folder that has a problem of its own.

**Open, for Gate B:** "overwrite" after a conflict would write over a file this version can't read, and over `People.toml` with other capitals on a disk that takes both names for one file.
