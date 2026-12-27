# SAST report, 2026-12-27, M2 first row: dates, alert plan, calendar file

**Scope:** `app/js/domain/tasks/recurrence.js`, `status.js`, `alerts-plan.js`, `ics.js`, and the change to `app/js/domain/days.js`. They read records that other people and programs write; none touches the page, the folder or the network.

| Tool | Result |
|---|---|
| `tests/sast.test.js`, `tests/shell.test.js` (no `innerHTML`, `eval` and the like outside `ui/html.js`; exact Content-Security-Policy; every script parses) | pass |
| Tests of hostile input in `tests/ics.test.js`, `recurrence.test.js`, `task-status.test.js`, `alerts-plan.test.js` | pass |
| 1 800 generated tasks in five time zones, their calendars read by two independent programs (Python's `icalendar` 7.3.3 and `dateutil`) | the same texts, dates and times to 2033; 4 alarms of tasks without a due time an hour apart on days when the clock changes, which the format does not avoid ([Alerts](../Alerts.md)) |
| semgrep | not run: not installed on this machine |
| Review by a separate agent | not run in this row; due at Gate B |

**Checked by those tests**

- ALR-0005: a title, note or tag with line breaks of any kind (U+0085, U+2028 and U+2029 included), `BEGIN:VALARM` or `END:VCALENDAR` starts no line of its own in the calendar file; control characters are left out. A time zone name that holds a colon is written in quotes.
- REC-0003: dates from the year 1 to 9999 and repetitions left for thousands of years take no longer than others; no date past the last a file can hold is given.
- ALR-0003, ALR-0004: the plan of 5 000 tasks takes well under a second; what a device remembers of alerts is forgotten 30 days after the alert no longer exists, so it does not grow without end.

**Open:** nothing known. The calendar file holds the titles and notes of the tasks in clear: M6 must say so where the person makes it.
