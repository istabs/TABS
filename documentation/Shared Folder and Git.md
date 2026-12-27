# Shared Folder and Git

Written in full in milestone M7.

TABS syncs as ContractMgr2 does: it reads and writes the folder you choose, refuses to overwrite a change made elsewhere without asking, and reads again when the window gets the focus. The folder may be on a shared drive, in OneDrive or Dropbox, or a git clone; TABS runs no git command. With a clone, you or another tool commit, pull and push; what a pull brings is treated like any change made elsewhere. A file left with git's merge markers is not valid, so it is reported as an error and not written until it is resolved; a synchronisation client's copy of a file is reported too ([Data Format](Data%20Format.md#problems)).

**Line endings in a git clone.** TABS writes line feeds. Git on Windows may be set to change them in the files it checks out (`core.autocrlf`); TABS reads both, and the next save writes line feeds again. To keep them from changing at all, put this line in a file named `.gitattributes` at the top of the data folder:

```
*.toml text eol=lf
```

**Encoding.** Save a file you edit by hand as UTF-8, the default of most editors. A file in another encoding is reported and not read, so that its accents are not lost.
