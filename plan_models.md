# Models and effort

As ContractMgr2's `plan_models.md`, with today's models. Copied into `plan_models.md` in M0; `CLAUDE.md` gains WABS's rule that every plan ends with this table.

| Milestone | Model | Effort |
|---|---|---|
| M0 Skeleton: the copied kernel and its tests | Sonnet 5.6 | medium |
| M1 Format, model, repository | Opus 5.6 | high |
| Gate A: review of the data format, before anything is built on it | Fable 5.2 | high |
| M2 Domain: recurrence, time zones, the alert plan, `.ics` | Opus 5.6 | high |
| M2 Domain: quick add, filters and sorts, board order, calendar grid | Sonnet 5.6 | medium |
| M3 Services | Opus 5.6 | high |
| Gate B: review of the write side | Fable 5.2 | high |
| M4 Shell | Opus 5.6 | medium |
| M4 Task, list, people and settings pages | Sonnet 5.6 | medium |
| M5 Board and calendar | Opus 5.6 | medium |
| M6 Alerts and PWA: planner wiring, timers, the worker | Opus 5.6 | high |
| M7 Shared folder and the seam for ContractMgr2 | Sonnet 5.6 | medium |
| M8 Security review and audit (SAST, DAST, traceability) | Fable 5.2 | high |
| M8 Fixes from the audit | Opus 5.6 | medium |
| M8 User Manual, Training, Presentation, Installation, UAT | Sonnet 5.6 | medium |

- Opus 5.6 is the default. It is at high effort where a mistake would be silent or hard to undo: the file format, dates across time zones and repetition, writes without transactions, and alerts (a reminder that never fires shows no error).
- Sonnet 5.6 takes the work whose criteria are objective: copies checked by the original's tests, and pages that follow the pattern of "How a page is built".
- Fable 5.2 is only for the two review gates and the final audit, where finding the problem is the hard part.
- Escalation: a milestone that fails its criteria twice is repeated one model up before effort is raised. xhigh is for diagnosing a failure; max is not used.
- Haiku 5.5 leads no milestone; it suits sub-agents that search ContractMgr2 for the file to copy.
- Parallel work in separate worktrees: the two halves of M2; the pages of M4 with M5 once the shell is merged.
