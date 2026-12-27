# DAST report, 2026-12-27, M6: alerts and PWA

**Environment (what was really tested):** `NO_OPEN=1 node serve.js 8799`, `npm run smoke` and scripts driving headless Chrome on this computer, on the code of the branch before its commit.

| Probe | Result |
|---|---|
| OWASP ZAP 2.17.1 baseline, `tools/zap/baseline.yaml` (spider, AJAX spider, passive rules) | 0 high, 0 medium, 0 low, 1 informational (Suspicious Comments, 30 places), accepted as in M0 |
| `tests/serve.test.js` (methods, Host header, traversal, hidden files) | passes |
| `npm run smoke`, on the demonstration | as in M5, and: a reminder comes as a toast to the page looked at and opens its task, the bell and the title count it, it is dismissed; with another tab in front it comes as a notification with its buttons; no console error and nothing refused by the policy; nine addresses do not scroll sideways at 390 points |
| A reminder set two minutes ahead, with the page hidden | due 18:56:34, shown 18:56:35; nothing before |
| A folder in the browser's own file system, notifications allowed | Snooze with the page open and with it closed; a reminder that came due with the page closed is shown by the worker, once; the calendar saved, the second time found the same, and downloaded |

In the last row the worker's code was called by the script (`showDue()`, and an event made for the button), not by the browser. No active scan was run: the server only serves static files. Not tested: a real click on a notification, the browser waking the worker by itself, the number on the icon of the installed application, how each system shows notifications, Safari and Firefox, a folder chosen by hand, a phone, a screen reader.
