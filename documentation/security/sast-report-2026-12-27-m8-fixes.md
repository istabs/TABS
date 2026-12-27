# SAST report, 2026-12-27, M8: fixes from the audit

**Scope:** the changes of the branch `fix/m8-audit` over version 0.3.0, and the whole application again with the audit's tools. What was found and what was done, by number, is in [M8 Audit](../M8%20Audit.md).

| Tool | Result |
|---|---|
| `npm test` (655 tests, 56 more than at the audit) | pass |
| semgrep 1.190.0 (`--metrics=off`), the rule sets of the audit: 156 rules, 70 files | 0 findings (the audit had 6, the actions named by a tag) |
| The 43 security controls the audit removed one at a time, removed again | 41 make a test fail. The two that do not are second guards behind another: the server's check that a path stays in the project (a path outside begins with no public name) and the own-property check of a role (a value that is no role is refused after it) |
| 36 more: each control added by the fixes, and the audit's changed copies that no test noticed (the policy moved or with a directive twice, the library changed, the worker with `eval` or a request to another site, the server serving more, the workflow opened) | each makes a test fail |
| An unchanged copy, tested the same way | passes, so a failure above comes from the change |
| `strictdoc export` (0.30.4) | no error; 112 source pages, 53 of them tests (the audit had none) |
| `tests/docs.test.js`, every requirement | each has code and a test |

**Checked, by requirement**

- SEC-0001: the policy must be the first thing after the character set, in `<head>`, in no comment, each directive once. No script but the worker may ask the network, and the worker's two requests are compared word for word.
- SEC-0003, SEC-0004: every script the page or the worker loads is read, wherever it is, comments included, with more patterns. `attr()` refuses `style` and `srcdoc`.
- SEC-0006: the worker opens from a notification only an address that begins `#/`. A notification now carries its reminder (title, due day, moments), so that Snooze works with no page open; it is what the notification shows already, and stays in the browser.
- SEC-0007 (new): no start inside a frame.
- STO-0047 (new), STO-0006: an action on a record that changed since the page showed it is refused.
- STO-0002: the library is compared with its SHA-256.
- STO-0009: links are not followed; each name at the top of the project is asked for.

**Correction to the audit's report.** It said that 41 of the 43 removals made a test fail. Repeated on the same version, 38 did: beside the two of finding 33, the two above and the removal of tabs and line ends from an address went unnoticed. The last has a test now; none of the three opened anything.

**Open:** where the site is published (finding 4) and the points of finding 34 and 35 wait for the owner. A pattern in a test is a guard against a mistake, not against somebody who means to pass it.

**Not run:** a review of these changes by a separate reviewer (the audit had four; these fixes were read only by who wrote them); gitleaks and trufflehog; a comparison of `vendor/smol-toml` with its upstream release; the workflow of GitHub Pages itself with the actions named by commit, which runs only at the next push of `main`.
