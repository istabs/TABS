# Alerts

What alerts exist, when each is shown and the calendar file are decided by code that is written and tested (milestone M2); the pages, notifications and the button that saves the calendar arrive in M6. No server sends anything.

| State of the app | What you will get |
|---|---|
| Open | a count in the header, a toast, the count in the tab title |
| In the background | a system notification and a badge on the icon |
| Closed, installed in Chrome or Edge | a periodic check, hours apart, when the browser grants it |
| Closed, anywhere | a calendar file with alarms, to import or subscribe to |

On an iPhone nothing reaches you while the app is closed, except through the calendar file.

## Which alerts you get

- Each reminder of an open task that is yours or nobody's. On each device you will be able to choose only yours, or everybody's. While *Who am I?* has no answer, you get those of every task: one too many is better than one missing.
- A task with a due date and no reminder of its own reminds as the folder says (`remind_before`), or not at all if it says nothing.
- Each alert is shown once on each device, and once more if you put it off. If several of one task passed while the app was closed, you see the last one.
- A task you create today with a reminder for yesterday does not remind.

## The calendar file

- It holds the open tasks with a due date, as events (all day when there is no time) or as to-dos.
- A task that repeats from its due date repeats in the calendar on the same dates. One that repeats from its completion shows only the date it has now, and so do all to-dos.
- The file is a picture of the tasks when it was made: a task completed later stays in the calendar until you import the file again or the calendar program reads it again.
- Some programs, Google Calendar among them, may leave out the alarms of an imported file and use their own.
- The alarm of a task without a due time can come one hour early or late on a day when the clock changes.
