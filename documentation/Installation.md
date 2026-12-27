# Installation

TABS needs no installation of packages and no build step.

1. **By double click:** open `index.html` in Chrome or Edge.
2. **From the local server:** in the project folder run `npm start` (Node 20 or later) and use http://localhost:8438, or `node serve.js 8080` for another port. It listens on this computer only, and serves nothing but the application. Served this way the application also opens offline after the first visit and can be installed from the address bar.

The folders a browser remembers, and the permission to edit them, belong to the address the application was opened from (SEC-0005). Do not serve anything else on the same port, and prefer the local server to double click.

Editing needs Chrome or Edge on a computer; Safari, Firefox, iOS and Android open a folder for reading only.

To try it without a folder of your own, press **Try it with the example data** on the start page, or add `?demo` to the address.

## Published on GitHub Pages

The workflow `.github/workflows/pages.yml` runs the tests each time `main` is pushed and, when they pass, publishes what the local server serves (the page, `app/`, `assets/`, `vendor/`) and nothing else: neither your data, which never leaves your folder, nor the documents or the tests. The example is in it, as the demonstration. To turn it on once: on GitHub, *Settings › Pages › Source: GitHub Actions*.

- **The address matters.** Every project published by one GitHub account shares one address (`https://<account>.github.io`). For the browser they are one site: a page of any of them can reach the folders TABS remembers and delete the files it keeps to open offline (TABS fetches them again the next time it is opened with a network). Publish beside TABS only applications you trust, or give TABS an address of its own (*Settings › Pages › Custom domain*). Do not publish an application on the same address whose worker deletes every cache, as ContractMgr's does today.
- **Frames.** GitHub sends no header against being shown inside another page; TABS itself refuses to start there (SEC-0007).
- **The actions** of the workflow are named by commit. To take a newer one, read what changed, put the new commit and its version in the workflow, and run `npm test`.
- `npm test` there skips the few tests that need ContractMgr2 beside the project: run them on a computer that has it before merging.

## Security check with OWASP ZAP

With [ZAP](https://www.zaproxy.org/) installed, from the project folder (on a Mac; `8785` must be a free port):

```sh
mkdir -p /tmp/zap-report
sed -e 's/__PORT__/8785/g' -e 's|__REPORT_DIR__|/tmp/zap-report|g' tools/zap/baseline.yaml > /tmp/zap-plan.yaml
NO_OPEN=1 node serve.js 8785 &
/Applications/ZAP.app/Contents/Java/zap.sh -cmd -autorun /tmp/zap-plan.yaml
kill %1
```

It only reads pages (no attack), takes some minutes and writes `zap-report.md`. Expected: nothing high, medium or low, and one informational alert, *Suspicious Comments*. Run it on the local server only, never on the published site, whose computers are GitHub's.

## Checks

**Tests:** `npm test`; `npm run smoke` drives the demonstration in Google Chrome (`CHROME=<path>` when it is not in Applications). After a change to `example/`, `npm run gen-example` and `npm run stamp`. **Requirements and traceability:** `strictdoc export . --output-dir <folder outside the project>`.
