# Data Format

Every record of TABS is a text file in the data folder that the person chooses. This document describes each file and each field, the rules of the writer, and what the reader does with a file that is wrong. It is the reference for anyone who edits a file by hand and for the code: the fields are declared once, in `SCHEMAS` of `app/js/toml-io.js`, and `tests/data-format.test.js` fails when a field, a limit or a value is missing here.

A complete folder that uses every field and relation is in [`example/`](../example/settings.toml).

## The folder

```
<data folder>/
  settings.toml            organisation, time zone and roles          (ContractMgr2's file)
  people.toml              titles and people                          (ContractMgr2's file)
  tasks/
    tasks.toml             the lists, and the folder's alert defaults
    items/<id>.toml        one task
    journal/<id>.toml      what happened to that task, once something did
    calendar.ics           a calendar for other programs, written only when asked for ([Alerts](Alerts.md)), never read as data; a task that moves to another folder is taken out of it
```

`settings.toml` and `people.toml` are declared exactly as ContractMgr2 declares them and everything else is under `tasks/`, so one folder can serve both applications (LNK-0002). TABS ignores ContractMgr2's other files, hidden files (`.DS_Store`), other folders, other files at the top, and the temporary file Chrome or Edge keeps beside a file while writing it (`<name>.crswap`).

Two things are reported and not read (see [Problems](#problems)): anything inside `tasks/`, `tasks/items/` or `tasks/journal/` that is not one of the files above, and a copy of `settings.toml`, `people.toml` or `tasks/tasks.toml`, such as `people (conflicted copy).toml` or `settings (1).toml`. One of those three names in other capitals (`People.toml`) is reported too, and nothing is saved to that name until the file is renamed: on a disk that ignores capitals it is the same file. A journal with a twin in other capitals (`tasks/journal/A.toml` for the task `a`) is neither written, moved nor removed, and no save writes a journal as an ordinary file.

One file per task keeps each action to one file and each merge to one task. A folder of 5 000 tasks was measured to open in about one second and to be checked for changes in half a second (Chrome, on the browser's own file system; a network drive is slower).

### Restricted folders

A restricted folder keeps lists and tasks that only some people can open. It is a folder of its own, shared with those people only, and the format is the same:

```
<restricted folder>/
  tasks/
    tasks.toml             its lists
    items/<id>.toml        its tasks
    journal/<id>.toml      their journals
    calendar.ics           as above
```

- It has no `settings.toml` and no `people.toml`: a folder with one of them is a data folder of its own and is not joined. People, roles, time zone and reminder defaults are those of the base; `remind_at` and `remind_before` of a restricted folder are kept and not used.
- Nothing in the base says that a restricted folder exists.
- A task belongs in a list of its own folder. It may link to tasks of its own folder and of the base; any other link is reported.
- The ids of lists are of one folder only: a folder with the list id of another is taken for a copy of it and is not joined. Two folders may each have a list with the same name.
- A task with the same id in two folders is shown from the restricted one; the other file is reported.

A complete example is in [`example-restricted/`](../example-restricted/tasks/tasks.toml); it goes with `example/`. The address `?demo&restricted` opens the two in the demonstration. Which restricted folders a device has attached is kept by its browser and never in the data folder.

## Rules of every file

1. **Text and schema.** Every file is UTF-8 text (a byte order mark is accepted and not kept) and starts with `schema = 1`. A file with another number was written by a newer version: it is not read, and never written.
2. **Ids.** An id is 1 to 40 lower-case letters, digits and hyphens, not starting with a hyphen (lower case because macOS and Windows do not tell `A1` from `a1` in file names). It never changes, is never reused and is never derived from a field a person can edit. A new id is `n`, then 9 base-36 digits of the moment of creation, then 5 random characters (`n0mbx2k4w1a7f3q`), so ids sort in the order the records were made. The id of a task is its file name and is not written inside the file.
3. **Relations are stored on one side only**, and the other side is derived when the folder is read (`app/js/model.js`):

   | Stored in | Field | Derived |
   |---|---|---|
   | a task | `list` | the tasks of a list |
   | a task | `assignee` | the tasks of a person |
   | a task | `links` | the tasks that link to a task, a person or a record of ContractMgr2 |
   | a task | `tags` | the tags in use and the tasks of each |
   | a person | `title` | the people who hold a title |

4. **One action, one file.** A folder has no transactions. Completing a repeating task therefore moves the same file to its next date, and moving a task on the board changes only that task's `position`. The exception is a task moved to another folder ([restricted folders](#restricted-folders)): its file is written there, with the same id, before the old one is removed, so a move that stops half-way leaves two files and never none. What an action changed in a task is then noted in the task's [journal](#tasksjournalidtoml), a second file written after the first: when that fails, the task is saved all the same.
5. **One change, its own lines.** A change to one field changes only the lines of that field, and no line is rewritten by every save: a task's file keeps no moment of its last change (the file's own date tells it). Two people who change different fields of one task, each in a git clone, then get a clean merge, unless the two fields are on neighbouring lines.
6. **Types.**

   | Type | Written | Example | In memory |
   |---|---|---|---|
   | text | a string; over several lines when it has a line break | `title = "Call Ana"` | the string |
   | day | a TOML local date | `due = 2027-01-08` | `"2027-01-08"` |
   | time | a string of 24 hours | `due_time = "14:30"` | `"14:30"` |
   | moment | a TOML date-time in UTC, whole seconds | `created_at = 2027-01-02T09:00:00Z` | `"2027-01-02T09:00:00Z"` |
   | whole number | a TOML integer | `position = 1024` | the number |
   | yes/no | `true`; false is not written | `archived = true` | `true` / `false` |
   | id | a string | `list = "2"` | the string |
   | choice | one of a fixed list of strings | `status = "doing"` | the string |
   | texts | a list of strings | `tags = ["legal", "urgent"]` | the list |

   The reader also accepts a day written as `"2027-01-08"`, a time written as TOML's own `14:30:00`, and a moment with any zone or fractions of a second, which is converted to UTC and rounded down to the second. A moment without a zone is refused, because it is not clear when it was. Days and times are those of the organisation's time zone.
7. **Canonical layout.** The writer always produces the same text for the same content, so that synchronisation and `git diff` show only what changed:
   - `schema = 1`, then the fields in the order of the tables below, then the tables, then the lists of tables, with a blank line between blocks;
   - empty fields are left out: empty text, no day, `false`, an empty list, and a choice equal to its default. Zero is a value and is written;
   - lists of texts are sorted and without repeats (days of the week from Monday); lists of tables are sorted by id, completions by moment, then by their due date and person, entries and changes of a journal by moment. The checklist alone keeps the order of the person;
   - a text with a line break is written between `"""` lines, and its last line ends with a backslash so that the line break before the closing `"""` is not part of the text. Nothing is trimmed;
   - a required field is always written, even when it is empty, so that the record is not lost on the next read;
   - the file ends with one line break and uses line feeds only. Windows line endings are accepted when read, are not taken for part of a text, and become line feeds at the next save.
8. **Text survives exactly**: quotes, backslashes, line breaks of any kind, `#`, accents in composed or decomposed Unicode, emoji and control characters. Only half of a surrogate pair, which UTF-8 can't hold, becomes U+FFFD. Names and tags are compared with case, extra blanks and Unicode composition ignored, and stored as written.
9. **The writer refuses what the reader would not read back**, and a record with a property that is not a field, a key that is not valid or an id used twice in a list, with nothing written.
10. **Other versions.** A field added by a later version is an unknown key to this one: the task is read and shown, its file is reported and not written until the application is updated, so the new value is never lost. A version that does not know the journals (TABS 1.4.0 and earlier, ContractMgr2 1.15.1) reports the folder `tasks/journal` once, reads and writes the tasks as before, and notes nothing.
11. **Hand edits** are welcome: keys and tables may be in any order. Comments do not survive the next save by the application.

## Problems

Everything read from the folder is untrusted. The reader never fails on a bad file; it reports a list of problems, each with the file, the place (`checklist[id c1].text`, `line 12`) and a message.

| Level | When | What happens |
|---|---|---|
| error | the file is not UTF-8 text; has the marks of a git merge left unfinished (a line that begins with `<<<<<<<` or `>>>>>>>`; TABS writes such a line of your notes with its first character escaped); is not valid TOML; is empty; has no `schema` line, or another schema; has a day that is not in the calendar; has a name that is not an id; is larger than 5 MB; could not be read because another program holds it; is not a file of the application inside `tasks/`; is a copy of one of its files; is a folder of the application written with other capitals (`Tasks`); a required field is missing; a value has the wrong type, format or range; a key is not a field; two entries of a list have the same id | what was not understood is left out (the field, the entry or the whole file). The file is **blocked**: the application does not write it until it is fixed, because writing it would lose what was left out |
| warning | a rule is broken (too long, blank, a name or tag used twice, dates or a repetition that contradict each other, a link that is not one); a reference names something that does not exist; a task's file looks like a copy of another's; a journal is of a task that is not here, or that is in another folder | the value is kept as written and saved again as it is |

At most 100 errors and 100 warnings are listed for one file, followed by how many more it has; the page shows at most 500 in all, errors first.

A reference into a file that was not read whole (not at all, or with a part left out) is not reported: the error of that file is the problem to fix.

## settings.toml

| Field | Type | Meaning |
|---|---|---|
| `organisation` | text, at most 200 | the name shown for the folder |
| `time_zone` | text, at most 64 | the zone of "today" and of due times, such as `Europe/Lisbon`, which is also used when it is empty or unknown |

`[counters]` holds the last contract number given in each year (`2026 = 4`, 0 to 2147483647). It is ContractMgr2's: TABS keeps it as it is.

`[roles]` gives a role to people: the id of a person `=` `"admin"`, `"editor"` or `"viewer"`. Roles decide what the pages show; they do not protect the files.

## people.toml

Each `[[titles]]`:

| Field | Type | Meaning |
|---|---|---|
| `id` | id, required | |
| `name` | text, required, at most 50 | not used by another title |

Each `[[people]]`:

| Field | Type | Meaning |
|---|---|---|
| `id` | id, required | |
| `ref` | text, required, at most 30 | the short reference (initials), not used by another person |
| `name` | text, at most 200 | |
| `title` | id | a title |
| `organisation` | text, at most 100 | |
| `role` | text, at most 100 | the person's function, not the role of `settings.toml` |

## tasks/tasks.toml

| Field | Type | Meaning |
|---|---|---|
| `remind_at` | time | the moment of the day that counts as due for a task with a due day and no time; 09:00 when absent |
| `remind_before` | whole number, 0 to 525600 | minutes before the due moment at which a task with no reminders of its own reminds; absent, such a task does not remind |

Each `[[lists]]`:

| Field | Type | Meaning |
|---|---|---|
| `id` | id, required | |
| `name` | text, required, at most 100 | not used by another list |
| `colour` | choice | `grey` (the default), `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `purple`, `pink`: a name, so that each theme gives it a readable shade |
| `position` | whole number | the order of the lists; see [Positions](#positions) |
| `archived` | yes/no | the list is no longer offered; its tasks keep it |
| `created_at` | moment | |

```toml
# tasks/tasks.toml
schema = 1
remind_at = "09:00"
remind_before = 60

[[lists]]
id = "1"
name = "Work"
colour = "blue"
position = 1024
```

## tasks/items/&lt;id&gt;.toml

One task.

| Field | Type | Meaning |
|---|---|---|
| `title` | text, required, at most 300 | |
| `list` | id | a list; absent, the task is in none |
| `status` | choice | `todo` (the default), `doing`, `waiting`, `done` |
| `priority` | choice | `none` (the default), `low`, `medium`, `high`, `urgent` |
| `start` | day | not before this day; not after `due`. It moves with `due` when a repeating task is completed |
| `due` | day | |
| `due_time` | time | used only with `due` |
| `repeat` | table | see below; absent, the task does not repeat |
| `assignee` | id | a person |
| `tags` | texts, each at most 50 | "Legal" and "legal" are one tag |
| `links` | texts | each `kind:id`, with the kind `task`, `person`, `contract`, `tender`, `supplier` or `scope`. The last four are ContractMgr2's records: TABS does not read them, so one that does not exist is not reported |
| `position` | whole number | the order on the board; see [Positions](#positions) |
| `archived` | yes/no | hidden from the lists |
| `created_at` | moment | |
| `created_by` | id | a person; one since deleted is nobody, without a warning. The same for `done_by` and `by` |
| `done_at` | moment | only when `status` is done |
| `done_by` | id | a person, only when `status` is done |
| `notes` | text | plain text, with links written `[[kind:key]]` or `[[kind:key\|label]]`, as in ContractMgr2: `task`, `tender`, `supplier` and `scope` by id, `person` by reference, `contract` by number (and ContractMgr2's `report` by name); HTML in it is shown as text |

`repeat = { every = 2, unit = "weeks", weekdays = ["mon", "thu"] }`. With anything wrong in it, all of it is left out. In memory a task that does not repeat has `repeat` null. Weeks start on Monday.

| Field | Type | Meaning |
|---|---|---|
| `every` | whole number, required, 1 to 999 | how many units between dates |
| `unit` | choice, required | `days`, `weeks`, `months`, `years` |
| `weekdays` | texts | with weeks counted from the due date only: `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`; absent, the weekday of `due` |
| `day` | whole number, 1 to 31 | with months and years counted from the due date only: the day of the month aimed at. A shorter month uses its last day, and `day` is what brings the 31st back after February; absent, the day of `due` |
| `from` | choice | `due` (the default): the next date is the first of the pattern after the due date and after the day it was completed; `done`: the next date is the day it was completed plus the interval |
| `until` | day | the last day a date may fall on |

Each `[[checklist]]`, in the order of the person:

| Field | Type | Meaning |
|---|---|---|
| `id` | id, required | unique in the task |
| `text` | text, required, at most 300 | |
| `done` | yes/no | |

Each `[[reminders]]` has one of `before` and `at`:

| Field | Type | Meaning |
|---|---|---|
| `id` | id, required | unique in the task |
| `before` | whole number, 0 to 525600 | minutes before the due moment. Whole days (1440) are days of the calendar: the same time of the day, also when the clock changes in between |
| `at` | moment | a fixed moment. When a repeating task is completed it moves by as many days as `due`, at the same time of the day |

Each `[[completions]]` is one time a repeating task was completed:

| Field | Type | Meaning |
|---|---|---|
| `at` | moment, required | when |
| `by` | id | the person |
| `due` | day | the due date it had then |

```toml
# tasks/items/n0mbx2k4w1a7f3q.toml
schema = 1
title = "Monthly report"
list = "1"
priority = "high"
due = 2027-01-31
due_time = "17:00"
repeat = { every = 1, unit = "months", day = 31 }
tags = ["reports"]
links = ["contract:12"]
position = 1024
created_at = 2027-01-02T09:00:00Z

[[checklist]]
id = "c1"
text = "Collect the figures"

[[reminders]]
id = "r1"
before = 1440

[[completions]]
at = 2026-12-30T17:20:00Z
due = 2026-12-31
```

## tasks/journal/&lt;id&gt;.toml

The journal of the task `<id>`: what people wrote about it, and what was changed in it, noted by the application. The file is made with the first of them, so a task nobody touched has none. It says nothing of the creation of the task, which the task's own file tells.

**It is not read with the folder**, only when its task is shown or changed: thousands of journals do not make a folder slower to open. So what is wrong inside one shows with its task and not among the problems of the folder; what its name alone tells (a name that is not an id, a task that is not here) does.

Each `[[entries]]` is what a person wrote:

| Field | Type | Meaning |
|---|---|---|
| `id` | id, required | unique in the journal |
| `at` | moment, required | when it was written |
| `by` | id | the person; one since deleted is nobody, without a warning |
| `by_name` | text, at most 200 | the reference of that person when they wrote it, so that it can still be read then |
| `text` | text, required, at most 5000, not blank | plain text, with links as in the notes of a task |
| `edited_at` | moment | when it was last corrected; absent, never |
| `edited_by` | id | who corrected it last: the person who wrote it, or an administrator. Absent when it was never corrected, when who corrected it had not said who they are, and in an entry corrected before this field existed |
| `edited_by_name` | text, at most 200 | the reference of that person then, as `by_name` |

Each `[[changes]]` is one thing that was changed. The changes of one save have the same moment and person:

| Field | Type | Meaning |
|---|---|---|
| `at` | moment, required | when |
| `by` | id | the person, as above |
| `by_name` | text, at most 200 | as above |
| `field` | choice, required | the field of the task: `title`, `list`, `status`, `priority`, `start`, `due`, `due_time`, `repeat`, `assignee`, `tags`, `links`, `archived`, `notes`, `checklist`, `reminders`; an item of the checklist `ticked` or `unticked`; a repeating task `completed`, which went on to its next date, or that `undone`; the task moved to another `folder` |
| `from` | text, at most 300 | what it was, in words: the name of the list, the reference of the person, the day. Of `tags`, `links` and `reminders`, those removed; of `checklist`, the item before (absent: it is new). Always absent for `notes`, `ticked`, `unticked` and `folder` |
| `to` | text, at most 300 | what it became, in the same way. Of `tags`, `links` and `reminders`, those added; of `checklist`, the item after (absent: it was removed) |

A longer text is cut and ends with `…`. The names are copies, on purpose: they still say what they said when the list is renamed or the person is gone, and nothing in a journal keeps a list or a person from being deleted. A list of a restricted folder is not named in a journal kept elsewhere.

It is always in the folder of its task. A task that goes to another folder takes it along when it leaves the base; when it leaves a [restricted folder](#restricted-folders), the person chooses, and without it the new journal has only the line `folder`, which names no folder. A move that stops after the task was moved leaves the old journal where it was: it is listed among the problems. A task that is deleted takes its journal with it.

A journal is no proof: whoever can write in the folder can edit the file.

```toml
# tasks/journal/n0mbx2k4w1a7f3q.toml
schema = 1

[[entries]]
id = "n0mc1a2b3c4d5e6"
at = 2027-01-04T15:30:00Z
by = "1"
by_name = "CSA"
text = "The figures of December come only on the 10th."

[[changes]]
at = 2027-01-04T15:32:00Z
by = "1"
by_name = "CSA"
field = "due"
from = "2027-01-08"
to = "2027-01-15"
```

## Positions

A position is any whole number between -9007199254740991 and 9007199254740991. Lower comes first; equal positions, and records without one (which come last), are ordered by id. A record put between two others takes a number between theirs, so only its own file changes. When two neighbours leave no number free between them, the application gives new positions to as many neighbours as it needs, and their files change too.
