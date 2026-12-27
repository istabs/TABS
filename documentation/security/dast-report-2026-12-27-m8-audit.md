# DAST report, 2026-12-27, M8: security review and audit

**Environment (what was really tested):** version 0.3.0 (commit `3761954`), unchanged. Locally: `NO_OPEN=1 node serve.js <free port>` and the server started in-process by the scripts, on this computer, with headless Google Chrome. Published: `https://istabs.github.io/TABS/`, **visited only** (ordinary requests and one browser; no scan, nothing sent to it). The findings are in [M8 Audit](../M8%20Audit.md), by number.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider 70 addresses, AJAX spider 2 423), on the local server | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 32 places in 21 files), accepted as in M0 |
| `tests/serve.test.js` | passes |
| 46 raw requests to the local server: `..` plain, encoded and with backslashes, `//etc/passwd`, an absolute address, a null, a bad escape, hidden names, `tests/`, `tools/`, `documentation/`, `example/`, `uat/`, `.git`, top-level documents, other capitals; hosts `evil.example`, `localhost.evil.example`, `127.0.0.1.evil.example`, `localhost:<port>@evil.example`, none; POST, PUT, DELETE, OPTIONS, TRACE, CONNECT | only the application's own files are answered, to `localhost`, `127.0.0.1` and `[::1]` only; 403, 404, 400, 421 or 405 for the rest. Every answer carries `nosniff`, `no-referrer`, `X-Frame-Options: DENY` and `frame-ancestors 'none'` |
| `npm run smoke`, on the demonstration | all well, no console error and nothing refused by the policy |
| A data folder whose every text is hostile (organisation, people, titles, lists, tasks, tags, notes with links, checklist, keys, values of the wrong kind, file names), in Chrome: 61 addresses, each as a page and with the side panel; hostile queries; ids such as `__proto__`; then three tasks saved through the form | nothing ran, no element or attribute injected, no address with `javascript:` or `data:`, no refusal by the policy, no error; the texts are shown as text and written back as typed. One browser warning: a hostile `due` in the address of a new task is not a date |
| The same folder: a reminder coming due, the bell, the title of the tab, the Alerts page | text only |
| The published site: 23 addresses asked for | only `index.html`, `sw.js`, `manifest.webmanifest` and files of `app/`, `vendor/` and `assets/` answer 200, equal to the repository; `tests/`, `example/`, `documentation/`, `requirements/`, `tools/`, `uat/`, `serve.js`, `package.json`, `CLAUDE.md`, `PLAN.md`, `README.md`, `LICENSE`, `.git/config`, `.github/` answer 404 |
| The published site's headers | `strict-transport-security`; no `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` or policy header; `access-control-allow-origin: *` (the hosting's, on public files) (finding 17) |
| The published site in Chrome, demonstration | loads with no error; the worker is active and controls the page; cache `tabs-<build>` with 70 files; opens again with the network cut for the page and the worker |
| The published site, then one visit to the published ContractMgr of the same address | TABS's cache is deleted; ContractMgr's page reads the folders TABS remembers; TABS with the network cut is "This site can't be reached" (finding 4) |
| The published site inside a frame of another origin | it runs (the demonstration); no folder chooser there; of 1 folder remembered at the top level the frame sees 0 (finding 17) |
| Findings 1, 2, 3, 9 and 22 on a folder in the browser's own file system, and finding 16 on the demonstration, through the real controls | each reproduced as [M8 Audit](../M8%20Audit.md) describes |

No active scan was run: the server only serves static files, and the published site is on a hosting that is not ours to attack.

**Not tested:** a ZAP run against the published site; a real click on a notification; the browser waking the worker; the icon badge; a real drag; the folder chooser and a real disk; Edge, Safari and Firefox; a phone; Windows; a screen reader; finding 28 (memory) in a browser.
