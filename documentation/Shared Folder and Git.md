# Shared Folder and Git

Written in full in milestone M7.

TABS syncs as ContractMgr2 does: it reads and writes the folder you choose, refuses to overwrite a change made elsewhere without asking, and reads again when the window gets the focus. The folder may be on a shared drive, in OneDrive or Dropbox, or a git clone; TABS runs no git command. With a clone, you or another tool commit, pull and push; what a pull brings is treated like any change made elsewhere. A file left with git's merge markers is not valid, so it is reported as an error and not written until it is resolved; a synchronisation client's copy of a file is reported too ([Data Format](Data%20Format.md#problems)).

**When a file changed behind an open page.** TABS compares the text of a file with the text it last read, just before writing it.

| The file | What TABS does |
|---|---|
| one task, changed elsewhere | asks: reload, or overwrite with your version |
| one task, deleted elsewhere | asks: reload, or write it again |
| `settings.toml`, `people.toml` or `tasks/tasks.toml`, changed elsewhere | saves nothing and offers only to reload: the file holds many records, and yours would replace those added meanwhile (a list, a person, a contract number of ContractMgr2). Make the change again after reloading |
| any file, changed into one TABS does not understand (a newer version's, another encoding, a merge left unresolved) | saves nothing, overwriting included, and shows the problem |

Moving a task on the board may renumber its neighbours. Those are read again first, so a change someone made to a neighbour is kept and never asked about.

**Line endings in a git clone.** TABS writes line feeds. Git on Windows may be set to change them in the files it checks out (`core.autocrlf`); TABS reads both, and the next save writes line feeds again. To keep them from changing at all, put this line in a file named `.gitattributes` at the top of the data folder:

```
*.toml text eol=lf
```

**Encoding.** Save a file you edit by hand as UTF-8, the default of most editors. A file in another encoding is reported and not read, so that its accents are not lost.
