# Shared Folder and Git

How several people, or several computers, work on one data folder, and what to do when two of them change the same thing.

TABS reads and writes the folder you choose. It runs no git command and talks to no server: something else (a shared drive, a sync client, you with git) carries the files between computers.

## What you will see

- When you come back to the window, and every minute, also while its window is hidden, TABS reads the folder again and shows what others changed. It waits while a form has something not saved, while you drag a task, type in a box or have a list of choices open.
- Before it saves, TABS compares the file with what it last read, and does not write over a change made elsewhere without asking.

| The file changed behind your page | What TABS does |
|---|---|
| one task, changed elsewhere | asks: reload, or overwrite with your version |
| one task, deleted elsewhere | asks: reload, or write it again |
| `settings.toml`, `people.toml` or `tasks/tasks.toml` | saves nothing and offers only to reload: the file holds many records, and yours would replace those added meanwhile. Make the change again after reloading |
| any file, changed into one TABS does not understand (a newer version's, another encoding, a merge left unfinished) | saves nothing, overwriting included, and shows the problem |

Moving a task on the board may renumber its neighbours. Those are read again first, so a change someone made to a neighbour is kept.

## A shared drive

Choose the folder on the drive on each computer. Nothing else is needed. If the drive is disconnected, the page says once that the folder could not be read and keeps showing what it read; it carries on when the drive is back.

## OneDrive, Dropbox, Google Drive, Syncthing

Keep the data folder inside the synchronised folder and, where the client offers it, set it to be **kept on this device** (a file that is only online can't be read).

When two computers change one file before they sync, the client keeps both, under a second name. TABS does not read the second one and lists it under *Problems*:

| You find | Do |
|---|---|
| `tasks/items/n…q (conflicted copy).toml`, `n…q-DESKTOP.toml`, `people (1).toml` and the like | open both files in a text editor, copy what is missing into the one with the original name, delete the copy |
| `n…q-laptop.toml`, a copy whose name is still a valid name | it is read as a second task and reported as a likely copy; compare them and delete one |

## A git clone

Make the data folder a repository of its own, separate from the application's. Each change TABS makes is one task file and, when something was changed or written, its journal in `tasks/journal/`, so commits are small and two people who change different tasks never conflict. Two who change one task conflict in its journal, and resolve it as any other file: keep both sets of entries and changes.

1. Put these lines in `.gitattributes` at the top of the data folder, so that Windows does not change the line endings:

   ```
   *.toml text eol=lf
   ```

2. Commit everything, `tasks/calendar.ics` too if other programs read it from the repository (leave it out, in `.gitignore`, if not).
3. **Before you pull**, finish what you are typing and commit what changed. A pull is like any change made elsewhere: the page shows it within a minute, or at once when you return to it.
4. Pull and push with your usual tool, as often as suits you.

### When a pull conflicts

Git writes both versions into the file, between lines that begin with `<<<<<<<` and `>>>>>>>`. TABS does not read such a file: it lists it under *Problems* with the line, and never writes over it. That also holds when the conflict is inside a task's notes, where the file would otherwise look valid. To resolve it:

1. Open the file and, for each marked block, keep what is right of the two versions.
2. Delete the lines that begin with `<<<<<<<`, `=======` and `>>>>>>>`.
3. Save the file as UTF-8. TABS reads it again within a minute.
4. `git add` the file and commit.

To take one side whole: `git checkout --ours <file>` or `git checkout --theirs <file>`, then add and commit. Two changes to neighbouring lines of one task (status and priority, say) conflict in git even though they don't contradict each other; keep both lines.

## Restricted folders

Each [restricted folder](User%20Manual.md#restricted-folders) is a share of its own, with its own permissions, carried in any of the ways above. What is said of one folder holds for each. In addition:

- A move of a task between folders is a file written in one share and removed from another, and the two synchronise separately. Another computer can see the task twice for a while (listed in **Problems**: wait before removing a copy), or not at all until the new file arrives.
- A share keeps old versions and removed files: a task that was ever in the data folder can be found there.
- In git, make each restricted folder a repository of its own, with its own remote and permissions. Do not add it to the data folder's repository, not even as a submodule: that would name it where everybody reads.

## Encoding

Save a file you edit by hand as UTF-8, the default of most editors. A file in another encoding is reported and not read, so that its accents are not lost.
