# SAST report, 2026-12-27, M6: alerts and PWA

**Scope:** `alerts.js`, `alerts-device.js`, `idb.js`, `services/alerts.js`, `ui/pages/alerts.js`, the handlers added to `sw.js`, and the changes to `alerts-plan.js`, `repo.js`, `main.js`, `ui/folders.js`, `ui/pages/settings.js`, `index.html` and the styles.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy, unchanged; every script parses) | pass |
| `tests/alerts*.test.js`, `ui-alerts.test.js`, `services-alerts.test.js`, `pwa.test.js`: none, one, many, each role, each permission, storage that fails, hostile text, odd messages | pass |
| Each guard switched off in turn, in a copy (56 changes) | 55 make a test fail, five of them after the tests were strengthened. The other is a second check: the demonstration keeps its alerts in memory anyway |
| `strictdoc export` | no error |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in this milestone; the audit of M8 covers it |

**Checked by those tests**

- SEC-0006: the snapshot for the worker holds only titles, days and moments of alerts not shown yet, at most 1 000, only once notifications are allowed, and is removed when they no longer are. The demonstration keeps nothing.
- SEC-0006: `importScripts`, forbidden until now, is allowed once, in `sw.js`, with fixed files of the application that the worker also keeps.
- ALR-0008: the worker opens only addresses under its own scope; the page follows only `#/…` from a message, asking first when something typed would be lost. Pages outside the scope get no message.
- ALR-0011: the calendar goes through the repository (role, reading only, the lock of the tabs, a folder that is gone), and is never written over a file that is not a calendar of TABS.
- SEC-0004: titles are text in the page; a notification takes only text.

**Known limits:** a notification shows the title of the task, also on a locked screen; the manual says so. What the browser keeps can be read by whoever uses the same browser profile.
