# Alerts

Which reminders reach you, when, and what to do so that none is missed. TABS sends nothing through a server: your browser and, if you want it, your calendar program do the reminding.

| State of TABS | What you get |
|---|---|
| Open, and you are looking at it | a message in the page, a number on the bell in the header and at the start of the tab's title |
| Open behind other windows, in another tab or minimised | a notification of the system with **Open** and **Snooze**, once you have allowed it, and a number on the icon of the installed application |
| Closed, installed in Chrome or Edge | what came due, when the browser decides to look: hours apart, or not at all |
| Closed, anywhere | the alarms of the calendar file, in your calendar program |

**For something that must not be missed, use the calendar file.** With TABS closed nothing else is certain, and on an iPhone nothing else reaches you.

## Allow notifications

1. Press the bell in the header, then **Allow notifications…** and accept what the browser asks.
2. Press **Show a test notification**. If nothing shows, the system is keeping the notifications of the browser off or silent: on a Mac, *System Settings › Notifications*; on Windows, *Settings › System › Notifications*.

This needs TABS opened from an address (`npm start`, or a site with https). Opened by double click on `index.html`, it reminds only in the page.

## The Alerts page

- The first table has the reminders that wait for you: the last one of each task. One stays there until you complete the task, change its date or reminder, put it off (**10 min**, **1 hour**, **Tomorrow**) or **Dismiss** it. Opening the task does not remove it.
- **Tomorrow** is at the hour the folder gives in *Settings › Due at*.
- **Coming** lists the next ones.
- None of this changes the tasks: what you put off or dismiss is noted in this browser only, and other people and your other devices are not affected.

## Which reminders you get

- Each reminder of an open task that is yours or nobody's. Under **On this device** you can choose only yours, or everybody's. While *Who am I?* has no answer you get those of every task.
- A task with a due date and no reminder of its own reminds as the folder says in *Settings › Remind before*, or as you choose for this device.
- Each is shown once on each device, and again if you put it off. If several of one task passed while TABS was closed you see the last one. More than three at once come as one notification.
- What came before you first opened the folder on this device is not shown.
- The number on the icon counts tasks overdue and due today. It stays as it was while TABS is closed.

## How punctual it is

With TABS open, a reminder comes at its moment, also while its window is hidden. TABS reads the folder again every minute, so what it knows of the changes of others is up to a minute old, plus the time a shared folder takes to bring them: a task completed elsewhere a moment ago may still remind you, and its notification closes at the next reading.

It does not read the folder while a form has something not saved or a question is open. Leave neither behind when you go to another window: until you come back, you are reminded of the tasks as they were.

A task added after the moment its reminder would have come reminds once, when it is due: with *Remind before: 1 day*, one added today at 10:00 for tomorrow at 09:00 reminds tomorrow at 09:00. If only some of its reminders had already passed, the others come as you set them. A task added when its due moment has passed gives no reminder; it shows as overdue. The calendar file does not do this: it has the reminders as they are written.

A reminder at a moment, in a task that repeats, keeps its time of day; if that time does not exist on one of the dates (the night the clock goes forward), it moves one hour later and stays there.

In a tab that has been in the background for some minutes, browsers slow the clock and it can come up to a minute late. A browser that saves memory or battery can put such a tab to sleep: then nothing is read, and the reminder comes when you go back to it. After the computer itself slept, the first reminders may be of tasks completed meanwhile, until the folder is read.

## The calendar file

**Download** gives `tasks.ics`, to import into a calendar program. **Save in the data folder** (editors and administrators) writes `tasks/calendar.ics` with the tasks of everybody, for programs that read a file from the shared folder.

- It holds the open tasks with a due date, as events (all day when there is no time) or as to-dos.
- A task that repeats from its due date repeats in the calendar on the same dates. One that repeats from its completion shows only the date it has now, and so do all to-dos.
- A reminder at a moment comes, for a task that repeats, as long before each date.
- It is not written to the data folder while a file it needs is not understood (*Problems* says which).
- The file is a picture of the tasks when it was made. Make it again after the tasks change: a task completed later stays in the calendar until then. Only a task that moves to another folder leaves it by itself.
- Some programs, Google Calendar among them, may leave out the alarms of an imported file and use their own.
- The alarm of a task without a due time can come one hour early or late on a day when the clock changes.

## Restricted folders

The reminders and the number on the icon are of the data folder and of the [restricted folders](User%20Manual.md#restricted-folders) attached on this computer, together.

- **Attached now:** its reminders come from that moment on. Those that had already passed are not shown.
- **Not available:** its reminders do not show in the page, but nothing is forgotten. When it is back, what you had dismissed or put off is still so. With TABS closed, its reminders can still come, as they were when it was last read.
- **Detached:** the titles of its coming reminders are removed from this browser at once, and its notifications close. If the browser could not remove them, TABS says so: keep the page open for a few minutes.
- **Its calendar file is its own.** An editor chooses, beside **Save in that folder**, which folder the file is made for; it has the tasks of that folder only. **Download** has the tasks of every folder that is open: keep that file where only you can open it.
- **A task that moves to another folder** is taken out of the calendar file of the folder it leaves. A calendar program that already read the file may keep it until it reads it again. It is not added to the calendar of the folder it goes to: save that one again.

## What stays in the browser

If the browser's storage is full or does not answer, TABS remembers by itself while it is open, and tries again every minute.

The choices of this device, which reminders it showed and, once notifications are allowed, the titles and dates of the coming ones, so that they can show while TABS is closed. Notifications show the title of the task: on a shared or locked screen, others can read it. To remove all of it, clear the data of the site in the browser.
