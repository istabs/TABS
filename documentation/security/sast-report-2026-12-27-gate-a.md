# SAST report, 2026-12-27, Gate A, review of the data format

**Scope:** everything that reads or writes the data folder: `app/js/toml-io.js`, `model.js`, `repo.js`, `storage.js`, `util.js`, and the page that shows problems in `main.js`.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy; every script parses) | pass |
| Tests of hostile input in `tests/toml-io.test.js`, `model.test.js`, `repo.test.js`, `storage.test.js` | pass |
| 60 000 generated tasks written, read and written again (three seeds) | the same data and the same bytes each time |
| Review by a separate agent, given the code and no conclusions | 2 medium, 5 low, 1 note; no script injection, prototype pollution or path outside the folder found |
| semgrep | not run: not installed on this machine |

**Findings of the review.** The medium ones and most of the low ones lose or alter data; none gives an attacker code or access. Each fix started from a failing test.

| # | Level | Finding | What was done | Requirement |
|---|---|---|---|---|
| 1 | medium | a file that is not UTF-8 is read with its accents replaced, saved so, and the outside change is not seen as a conflict | fixed: reported, left out, not written | STO-0014 |
| 2 | medium | Windows line endings add a carriage return to each line of a text at every round | fixed | STO-0015 |
| 3 | low | an id that looks like a day that does not exist makes the application write a `settings.toml` it then refuses | fixed | STO-0014 |
| 4 | low | the writer accepts an impossible time, an invalid key, an id used twice and a value that is not text | fixed: refused before anything is written | STO-0026 |
| 5 | low | a moment whose year in UTC is outside 1 to 9999 is read into a value that can't be saved | fixed: an error when read | STO-0014 |
| 6 | low | a save that succeeded is reported as failed when the file's time can't be read after it | fixed | STO-0020 |
| 7 | low | one 5 MB file gives half a million problems and a page of 44 MB | fixed: at most 100 errors and 100 warnings a file, 500 on the page | STO-0014 |
| 8 | note | `1.0` is accepted as a whole number, and one near 2^53 with a fraction is rounded | accepted: no field needs such numbers | STO-0014 |

**Open, for Gate B:** when a file changed outside behind an open form is one this version can't read (a newer schema, another encoding), the save is a conflict, and the person's choice to overwrite would write over it.

**Not checked:** a save that fails half-way on a real disk or network drive, and a folder chosen by hand (WEB-STO-001, WEB-STO-005, WEB-STO-008). Roles are not enforced yet: the services that check them arrive in M3.
