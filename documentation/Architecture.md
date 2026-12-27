# Architecture

As built (M0). The intended design is in [PLAN.md](../PLAN.md).

A static page: HTML, CSS and classic scripts in the namespace `TABS`, no build step. A service worker (`sw.js`) keeps only the application's own files in a cache named `tabs-<fingerprint>` and drops only caches of that prefix, so that another application on the same address keeps its own.

## Copied from ContractMgr2 (namespace and texts only)

`app/js/storage.js`, `util.js`, `theme.js`, `toast.js`, `row-link.js`, `return-to-core.js`, `sw-register.js`, `version.js`, `build.js`, `domain/days.js`, `ui/html.js`, `ui/forms.js`, `ui/dialog.js`, `ui/who.js`, `ui/detail-panel.js`, `app/css/app.css`, `toast.css`, `serve.js`, `tools/stamp.js`, `tools/bump.js`, `vendor/smol-toml/` (loaded from M1), `uat/uat-checklist.html`, `strictdoc_config.py`, the Pages workflow and the tests of each.

## Changed

| File | Change |
|---|---|
| `ui/router.js` | TABS's routes |
| `ui/folders.js` | no WABS folders |
| `sw.js` | TABS's files; only `tabs-` caches are deleted |
| `serve.js` | port 8438; `.ics` served as a calendar; no `example/` until M1 |
| `shell.css` | without the rules of tenders and journals |

## New

`index.html`, `app/js/main.js` (a small shell; it grows in M4), `manifest.webmanifest`, `tools/gen-icons.js`.
