# Installation

TABS needs no installation of packages and no build step.

## What you need

| | |
|---|---|
| To edit | Chrome or Edge on a computer |
| To read only | Safari, Firefox, iOS or Android |
| For the local server | Node 20 or later |
| For notifications and installing as an app | TABS opened from an address (`http://localhost` or https), not by double click |

## Ways to open it

1. **By double click:** open `index.html` in Chrome or Edge. No notifications and no installation.
2. **From the local server:** in the project folder run `npm start` and use http://localhost:8438, or `node serve.js 8080` for another port. It listens on this computer only, and serves nothing but the application.
3. **Published**, see [below](#published-on-github-pages).

## Install it as an app

Opened from an address, choose **Install** in the address bar (Chrome or Edge). The app has its own icon and window, with shortcuts to **New task** and **Today**, and opens without the server after the first visit. To remove it, use the app's menu (**Uninstall**).

## New versions

Version 1.5.0 adds a journal to each task, in `tasks/journal/`, made with the first change: there is nothing to set up or to migrate. An older version goes on reading and writing the tasks but notes nothing, and lists the folder `tasks/journal` once among its problems: have everyone who uses a folder update.

With a new version published or served, TABS shows **A new version of TABS is ready** with a **Reload** button (also in an installed app, within an hour or when you come back to it). Finish what you are typing first. From a copy of the project, take the new files and reload.

The folders a browser remembers, and the permission to edit them, belong to the address the application was opened from (SEC-0005). Do not serve anything else on the same port, and prefer the local server to double click.

## Restricted folders

Lists and tasks that only some people may open live in a folder of their own, which needs Chrome or Edge ([User Manual](User%20Manual.md#restricted-folders)). Who sets it up:

1. Creates an empty folder outside the data folder, as a separate share: a folder of a network drive or SharePoint library, or a shared folder of Dropbox or OneDrive, with access for those people only.
2. Has each of them make it available on their computer (map the drive, or synchronise the share and set it to be kept on the device).
3. Has each of them open TABS on the data folder and attach it under **Settings** → **Restricted folders**, once per computer and per address.

Nothing is installed or changed in the data folder, and there is nothing to migrate from 1.1: without a restricted folder attached, TABS works as before. Have everyone who attaches one use version 1.2.0 or later.

A restricted folder has 30 seconds to answer each time it is read. A share that is slow, or that fetches its files only when they are opened, can take longer the first time: TABS then goes on without it and says so, and **Try again** gives it another 30 seconds. Keeping its files on the device (step 2) avoids it.

## What the browser keeps, and removing it

Your tasks are only in your folder. The browser keeps, per address: the folders it remembers, with the restricted folders attached to each, "Who am I?", the choice of theme and of panel, your reminder choices and which reminders it showed, and the application's files for offline use. **Clear the data of the site** in the browser's settings removes all of it; the folder is not touched.

## Backup

TABS keeps none. Keep the data folder somewhere that does: a drive with previous versions, a sync client, or git ([Shared Folder and Git](Shared%20Folder%20and%20Git.md)).

## Try it

To try it without a folder of your own, press **Try it with the example data** on the start page, or add `?demo` to the address.

## Published on GitHub Pages

The workflow `.github/workflows/pages.yml` runs the tests each time `main` is pushed and, when they pass, publishes what the local server serves (the page, `app/`, `assets/`, `vendor/` and the licence, as `LICENSE.txt`) and nothing else: neither your data, which never leaves your folder, nor the documents or the tests. The example is in it, as the demonstration. To turn it on once: on GitHub, *Settings › Pages › Source: GitHub Actions*.

- **The address matters.** Every project published by one GitHub account shares one address (`https://<account>.github.io`). For the browser they are one site: a page of any of them can reach the folders TABS remembers and delete the files it keeps to open offline (TABS fetches them again the next time it is opened with a network). Publish beside TABS only applications you trust, or give TABS an address of its own (*Settings › Pages › Custom domain*). Do not publish an application on the same address whose worker deletes every cache: those of ContractMgr and WABS delete only their own.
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
