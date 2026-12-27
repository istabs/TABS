# TABS

A Tasks application without an application server or a database: a static page whose records are text files in a folder the person chooses, built on the architecture of ContractMgr2 (`../ContractMgr2`), into which it is meant to be plugged later. The plan, one milestone at a time, is [PLAN.md](PLAN.md).

`../ContractMgr2` and `../Tertulias2` are **read-only references**: never write there.

## Architecture rules

- No build step, no framework. HTML, CSS and **classic scripts** (no ES modules: they do not load on `file://`), one global namespace `TABS`.
- Logic lives in pure modules without DOM, loaded by the browser and by Node, with the wrapper of `app/js/storage.js`.
- Libraries only in `vendor/`, pinned, with their licence.
- Layers: `ui/*` → `services/*` (the only code that writes) → `repo.js` → `model.js`, `toml-io.js`, `storage.js`; `domain/*` is pure.
- Everything read from the data folder is untrusted: validate on load, escape when shown.
- No inline script or event handler. A new script, style or image of the page goes into `index.html` and `sw.js`; after any change to a file `sw.js` keeps, `npm run stamp`.
- **Copy before writing:** reuse ContractMgr2's file, changing only the namespace, names and what differs; record each copy and change in `documentation/Architecture.md`.
- **No git code in the application** (sync is the shared folder's business), and no sender of notifications.

## Execution

- Auto mode applies inside **one milestone only**. At its end: report what was done and verified, name the next milestone with its model and effort, and wait. Also stop between the two rows of a milestone that has two, and at Gates A and B.
- Keep the State table of `PLAN.md` current (state, branch, what is left open).
- Every plan ends with a table of the model and effort per phase ([plan_models.md](plan_models.md)).

## Git

- Never edit or commit on `main` (the initial commit is the only one made there). One branch per change: `feat/`, `fix/`, `docs/`, `refactor/`, `chore/`.
- Requirements, code, tests and documentation of one change are committed together. Run all tests before each commit; do not commit a red tree.
- Merge with `git merge --no-ff` when the change is verified. Push only when asked.

## Required with every change

- **Requirements:** one per implemented behaviour in `requirements/*.sdoc`, stable UID `<AREA>-<NNNN>` (areas STO TSK LST REC ALR BRD CAL PPL LNK SYN PWA UI SEC), never reused or renumbered; withdrawn ones are marked, not deleted.
- **Traceability:** `// @relation(<UID>, scope=file|function|line)` in code and tests. `tests/docs.test.js` fails on a UID that does not exist.
- **Tests:** all border conditions (empty, blank, maximum and over, duplicates by case and space, zero/one/many, missing ids, failed write, each role, hostile input). A bug fix starts with a failing test.
- **Documentation:** update the affected files of `documentation/` (technical, installation, user manual, training, presentation); a new document goes into `documentation/README.md`.
- **Acceptance tests:** update `uat/uat-web-data.js`; ids are stable and append-only.
- **SAST and DAST:** every time plan mode is used; reports in `documentation/security/sast-report-<date>-<topic>.md` and `dast-report-…`, saying plainly what was not run.
- **Secrets and real data** never enter git.

## Commands

- `npm start` — local server at http://localhost:8438 (`NO_OPEN=1` does not open the browser)
- `npm test` — all tests (Node's runner, Node ≥ 20, no dependencies)
- `npm run stamp` — fingerprint the application's files into `sw.js` and `app/js/build.js`
- `npm run bump -- patch|minor|major` — raise the version (also stamps)
- `npm run icons` — draw the icons
- `npm run smoke` — the application in headless Chrome, with real clicks and drags (`CHROME=<path>`, `-- --shots <dir>`)
- `strictdoc export . --output-dir <dir outside the project>` — requirements and traceability
