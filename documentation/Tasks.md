# Tasks

The rules of a task, list and person. How to use the pages is in the [User Manual](User%20Manual.md); every field is in [Data Format](Data%20Format.md).

- **A task** has a title, and may have notes, a list, tags, a priority (low to urgent), a status (to do, doing, waiting, done), a start and a due date with a time, one assignee and a checklist in your own order.
- **Lists** have a name, a colour and an order. A list no longer used is archived, and its tasks keep it. **Tags** exist while a task has them; "Legal" and "legal" are the same tag.
- **Repetition:** every so many days, weeks (on chosen weekdays), months or years, counted from the due date or from the day it was completed, until a last day if you want. A task on the 31st uses the last day of a shorter month and returns to the 31st. Completing it moves the same task to its next date and keeps a line of the completion.
  - **Completed late:** it goes to the first date that is still to come. A daily task due on Monday and completed on Thursday is next due on Friday; Tuesday to Thursday are passed over, and the page says how many were. Completed early, it goes to the date after the one it had.
  - **What moves with it:** the start date and the reminders at a fixed moment, by as many days as the due date. The checklist is cleared.
  - **The last time:** when no date is left before its last day, the task is done.
- **Overdue:** with a due time, once that time has passed; without one, from the next day. The day is the one of the organisation's time zone, not of your computer.
- **Reminders:** some minutes, hours or days before the due moment, or at a fixed moment. "One day before" is the same time the day before. A task with a due day and no time counts as due at the hour the folder says, 09:00 if it says none.
- **Links** lead to other tasks, to people and to the contracts, tenders, suppliers and scopes of ContractMgr2.

## Who may do what

| | Viewer | Editor | Administrator |
|---|---|---|---|
| See everything | yes | yes | yes |
| Add, change, complete, move and delete tasks | | yes | yes |
| Add, change and order lists; add and change people and titles | | yes | yes |
| Delete lists, people and titles | | | yes |
| Change the reminder defaults, the organisation, the time zone and the roles | | | yes |

- A folder must keep at least one administrator once it has roles.
- **Deleting:** a task that another task links to, a list with tasks in it (done and archived ones too), a person who is assigned, linked or has a role, and a title someone holds are not deleted; the page says what holds them. To put a task or a list away and keep it, archive it.
- In a folder that ContractMgr2 also uses, people are deleted in ContractMgr2, which knows whether its contracts name them.

## Completing, undoing and reopening

- **Undo** gives the task back as it was before you completed it, with its dates and checklist. It is there until the page is closed or the task changes.
- **Reopen** puts a done task back in *To do* at any later time. It does not bring back dates that a repetition has moved.
- A task that was completed meanwhile in another tab is not completed twice.

## Writing a task in one line

`Call the supplier !high #legal @abs ^work due:2027-01-05 14:00`, typed in the box above each list of tasks.

| Write | For |
|---|---|
| `!low` `!medium` `!high` `!urgent` | the priority |
| `#tag` or `#"two words"` | a tag. A number alone, as in `Item #3`, stays text |
| `@ref` or `@"two words"` | the person, by reference |
| `^list` or `^"two words"` | the list |
| `due:` `start:` | a day: `2027-01-05`, `today`, `tomorrow`, `mon` to `sun` (the next one, today included), `+3d`, `+2w` |
| `14:00` right after `due:` | the time |

What cannot be understood (a person or list that does not exist, a day such as 30 February, a second priority) stays in the title, and the page says so. A `\` before a word keeps it as text.

## Finding tasks

- **Today** holds what is overdue and what is due today; **Upcoming** what is due later; **Overdue** what is late. These three show your tasks and those of nobody, and offer everyone's. **Done** holds what was completed. Archived tasks are hidden unless you ask.
- **Search** looks for every word you type in titles, notes, tags and checklists; accents and capitals do not matter.
- **Tasks** also filters by list, assignee, tag, priority and status, sorts (due date, priority, title, creation, board order, completion) and groups. All of it is in the address, so a view can be kept as a bookmark. Long lists come 50 to a page.

## Links in notes

`[[task:3]]`, `[[person:CSA]]`, `[[contract:2027-1|the lease]]`: as in ContractMgr2, a person is named by their reference, a contract by its number and the rest by id. TABS follows the links to tasks and people; the others are ContractMgr2's records and will be followed once TABS is part of it.

## Board and calendar

The board has a column for each status; moving a task to **Done** completes it. A repeating task moved there goes back to *To do* on its next date. The order in a column is the one you give it, the same for everyone who uses the folder. With a filter, a task moves among the tasks shown. A column shows 100 tasks and leads to the others.

The calendar shows each open and completed task on its due date, Monday first; moving it changes the due date (and a start date that would then be later). A repeating task shows on its current date only. Weeks are numbered as ISO 8601 does: week 1 is the one with the first Thursday of the year. A day of the month shows 4 tasks and leads to its week for the others.

Roles decide what the pages show; they do not protect the files.
