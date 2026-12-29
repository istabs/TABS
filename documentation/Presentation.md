# TABS in five minutes

For people who are deciding whether to use TABS. Version 1.5.0.

## The problem

A small team needs to keep track of who does what and by when. Most tools ask for accounts, a server or a subscription, and keep the data somewhere else.

## What TABS is

A tasks application that runs in your browser and keeps everything as readable text files in a folder of yours: a shared drive, a synchronised folder or a git repository.

- **No server, no database, no accounts.** Nothing to run or pay for.
- **Your data is yours.** One small text file per task, readable and correctable with any editor.
- **Installs like an app** and opens without the network.

## What you can do

| | |
|---|---|
| Plan | tasks with lists, tags, priority, start and due date, checklists, notes and links |
| Repeat | daily, weekly, monthly or yearly, from the due date or from when done |
| See | Today, Upcoming, a searchable list, a board and a calendar |
| Share | people, assignees and roles (viewer, editor, administrator) |
| Remember | a journal in each task: every change noted by itself, and what people write |
| Restrict | lists that only some people can open, in folders shared with them only, shown together with the rest |
| Be reminded | in the page, by system notifications, and in your calendar program |

## How working together goes

Each person opens the same folder, and whoever may see more attaches the restricted folders shared with them. Changes show within a minute. When two people change the same task, TABS asks before it writes anything over. Conflicts left by git or a sync client are reported, never read as if they were fine.

## What it does not do

- **No notification from a server.** With the application closed, the dependable reminder is the calendar file.
- **No access control of its own.** Roles decide what the pages show; the permissions of each folder's share decide who can read and change it. What is typed in an open task is read by everybody who has the data folder.
- **No proof of who did what.** "Who am I?" is a choice, and whoever can write the folder can edit its files, journals included.
- **No backup of its own.** Keep the folder somewhere that has versions.
- **Editing needs Chrome or Edge** on a computer; other browsers and phones read only.

## Where it comes from

It follows the architecture of ContractMgr2, so that it can later be plugged into it and share its people and roles.

## Try it

Open the application and press **Try it with the example data**: a demonstration in memory, where nothing is saved.
