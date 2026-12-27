# Installation

TABS needs no installation of packages and no build step.

1. **By double click:** open `index.html` in Chrome or Edge.
2. **From the local server:** in the project folder run `npm start` (Node 20 or later) and use http://localhost:8438, or `node serve.js 8080` for another port. It listens on this computer only. Served this way the application also opens offline after the first visit and can be installed from the address bar.

The folders a browser remembers, and the permission to edit them, belong to the address the application was opened from (SEC-0005). Do not serve anything else on the same port, and prefer the local server to double click.

Editing needs Chrome or Edge on a computer; Safari, Firefox, iOS and Android open a folder for reading only.

To try it without a folder of your own, press **Try it with the example data** on the start page, or add `?demo` to the address.

**Tests:** `npm test`; `npm run smoke` drives the demonstration in Google Chrome (`CHROME=<path>` when it is not in Applications). After a change to `example/`, `npm run gen-example` and `npm run stamp`. **Requirements and traceability:** `strictdoc export . --output-dir <folder outside the project>`.
