# Plugging into ContractMgr2

Written in full in milestone M7. The rules kept from the start:

1. A page is ContractMgr2's object (`title`, `render`, `actions`, `forms`, `mount`); a service is `(repo, actor, values)`; storage has ContractMgr2's interface.
2. Task code reaches helpers only through the namespace object, so that in ContractMgr2 a short script can alias them and register the pages.
3. `settings.toml` and `people.toml` are declared as ContractMgr2 declares them; everything else TABS writes is under `tasks/`, which ContractMgr2 ignores, as TABS ignores ContractMgr2's other files (LNK-0002). `tests/contractmgr2-compat.test.js` checks both when `../ContractMgr2` is there: the two declarations are equal, each writes the same text for the shared files, and each opens the other's example with no problem.
4. TABS refuses to delete a person in a folder that has ContractMgr2's records (`services/people.js`, `shared`), because it does not read them. Once plugged in, ContractMgr2's own delete is used, and it must also look at the tasks assigned or linked to the person.
5. The requirements copied from ContractMgr2 keep their ids.
6. The task services count on four rules that TABS's `repo.js` has and ContractMgr2's does not ([Gate B Review](Gate%20B%20Review.md)): a file no longer understood is never written over (STO-0043), a file of many records is never written over whole (STO-0044), nothing is saved to a name another file has in other capitals (STO-0042), and a form's save is compared with the text the form was drawn from (`repo.seen` and the `seen` of `save`, STO-0045; a repository without it ignores the argument, and the save is then compared as ContractMgr2 compares it today). They are marked in `repo.js` by those ids and must be taken into ContractMgr2's when TABS is plugged in. Without STO-0044, "Overwrite" on `settings.toml` takes back a contract number given meanwhile; this was confirmed in ContractMgr2 as it is today.
7. The page that runs a service offers "Overwrite" only when the conflict says `overwrite: true`, and runs the service again on a repository whose saves are forced, as ContractMgr2's `main.js` does (since its version 1.11.1 it also looks at `overwrite`).
8. The task pages use what TABS's shell adds to ContractMgr2's `ctx` ([Architecture](Architecture.md), "How a page is built"): `seen`, `fill`, `errors`, `now`, `done` with a button, and actions on a change of a box. ContractMgr2's `main.js` and `toast.js` must take them.

Until plugged in, the two applications must not be served from the same address: ContractMgr2's service worker deletes every cache but its own.
