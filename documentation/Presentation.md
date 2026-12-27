# Presentation

## What TABS is

A tasks application for a small team that keeps everything as readable text files in a folder of its own: a shared drive, a synchronised folder or a git clone. No server to run, no database, no accounts.

## Why

It follows the architecture of ContractMgr2, so that it can later be plugged into it and share its people and roles.

## Where it stands (version 0.3.0)

The application installs, opens a folder and reports what is wrong in it. Tasks, lists, tags, people and settings can be seen and changed, with roles, repetition, checklists and links, in lists, on a board and in a calendar. Reminders show in the page and as notifications of the system, and go to a calendar program as a file. A shared folder is read again every minute; conflicts left by git or a sync client are reported. The review and release follow (see [PLAN.md](../PLAN.md)). A demonstration runs on example data.

## What it will not do

It sends no notification from a server. With the application closed, Chrome and Edge may look for reminders now and then; the dependable reminder is the calendar file.
