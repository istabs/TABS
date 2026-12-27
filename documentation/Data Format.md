# Data Format

Not yet implemented: the files are declared in milestone M1, and a test will keep this document equal to the schemas.

The intended layout:

| File | Holds |
|---|---|
| `settings.toml` | organisation, time zone and roles (ContractMgr2's file) |
| `people.toml` | titles and people (ContractMgr2's file) |
| `tasks/tasks.toml` | the lists and the folder's alert defaults |
| `tasks/items/<id>.toml` | one task |
| `tasks/calendar.ics` | the calendar file, only when asked for |

Every action writes one file. Nothing of the folder is read or written by version 0.1.0.
