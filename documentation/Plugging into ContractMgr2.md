# Plugging into ContractMgr2

Written in full in milestone M7. The rules kept from the start:

1. A page is ContractMgr2's object (`title`, `render`, `actions`, `forms`, `mount`); a service is `(repo, actor, values)`; storage has ContractMgr2's interface.
2. Task code reaches helpers only through the namespace object, so that in ContractMgr2 a short script can alias them and register the pages.
3. `settings.toml` and `people.toml` are declared as ContractMgr2 declares them; everything else TABS writes is under `tasks/`, which ContractMgr2 ignores, as TABS ignores ContractMgr2's other files (LNK-0002). `tests/contractmgr2-compat.test.js` checks both when `../ContractMgr2` is there: the two declarations are equal, each writes the same text for the shared files, and each opens the other's example with no problem.
4. TABS refuses to delete a person in a folder that has ContractMgr2's records (`services/people.js`, `shared`), because it does not read them. Once plugged in, ContractMgr2's own delete is used, and it must also look at the tasks assigned or linked to the person.
5. The requirements copied from ContractMgr2 keep their ids.

Until plugged in, the two applications must not be served from the same address: ContractMgr2's service worker deletes every cache but its own.
