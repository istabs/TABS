# Shared Folder and Git

Written in full in milestone M7.

TABS syncs as ContractMgr2 does: it reads and writes the folder you choose, refuses to overwrite a change made elsewhere without asking, and reads again when the window gets the focus. The folder may be on a shared drive, in OneDrive or Dropbox, or a git clone; TABS runs no git command. With a clone, you or another tool commit, pull and push; what a pull brings is treated like any change made elsewhere. A file left with git's merge markers is not valid, so it is reported as an error and not written until it is resolved; a synchronisation client's copy of a file is reported too ([Data Format](Data%20Format.md#problems)).
