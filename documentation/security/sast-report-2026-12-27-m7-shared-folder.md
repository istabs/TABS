# SAST report, 2026-12-27, M7: shared folder and the seam for ContractMgr2

**Scope:** the changes to `toml-io.js` (merge marks) and `main.js` (the refresh each minute, waiting for a reading, one message per failure), their tests, `tests/contractmgr2-compat.test.js` and the two documents.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy, unchanged; every script parses) | pass |
| `tests/toml-io.test.js`, `main-shell.test.js`: marks alone and both, in texts and in Windows line ends, lines that only look like them; hidden page, drag, choice, box, question, unsaved form, overlapping readings | pass |
| Each new guard switched off in turn, in a copy (14 changes) | all make a test fail, two of them after tests were added |
| `strictdoc export` | no error |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in this milestone; the audit of M8 covers it |

**Checked by those tests**

- SYN-0002: a file with marks is blocked: not read and never written, overwriting included. What TABS writes itself can't contain a mark.
- SYN-0001: reading each minute changes nothing on disk, and does not draw over what the person is doing.
- LNK-0004: the compatibility tests only read `../ContractMgr2`; nothing was written there.

**Known limits:** a file written by hand, or by ContractMgr2, with a text line that begins as a mark is blocked until that line is changed. A side panel open is drawn again when the folder changes.
