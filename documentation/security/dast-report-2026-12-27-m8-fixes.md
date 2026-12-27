# DAST report, 2026-12-27, M8: fixes from the audit

**Environment (what was really tested):** the branch `fix/m8-audit` over version 0.3.0, on this computer, served by `serve.js` (or, for the frame, by a server without its headers, as the published site), in headless Google Chrome. Nothing was asked of the published site.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml`, on the local server | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments), accepted as in M0 |
| `npm run smoke`, now also with a form kept while another is saved and the start view | all well, no console error and nothing refused by the policy |
| The hostile data folder of the audit | nothing ran, nothing injected |
| Finding 1: a person named with U+2029 before `<<<<<<<`, saved by an editor | saved and read back; no problem, everybody keeps their role |
| Finding 2: a repeating task completed elsewhere while Search has the keyboard, then ticked | nothing written: two completions in the file, not three |
| Finding 3: Delete asked on one task, Back, then the answer | the question closes at once; both tasks stay |
| Finding 9: Close this folder | menu, bell, name and "Who am I?" not shown, and no person left in the box |
| Finding 16: `http://localhost:<port>//evil.example/..%2f/?demo` | 400: the application does not start there |
| Finding 17: the demonstration in a frame of another site, with no header against it | does not start; offers to open in its own window. Not in a frame it starts |
| Finding 22: `tasks/items/constructor.toml` | reminds as the others |

No active scan was run: the server only serves static files.

**Not tested:** the published site with these changes (nothing was pushed); the cache deleted by another application and fetched again, in a browser (only in the tests, on a stand-in of the worker); findings 7, 8, 10, 19 and 20 in a browser, except the form kept in Settings (the rest in the tests); a real click on a notification; a real slow or full storage; Edge, Safari and Firefox; a phone; Windows; a screen reader.
