# Steam Cloud saves

The desktop game keeps every save in one folder of its own, as plain JSON files, so Steam Cloud's
Auto-Cloud can carry them between a player's computers. Nothing in the game knows about Steam:
Steam downloads the folder before the game starts and uploads it after the game quits, and when
both computers changed saves while offline, Steam's own prompt asks which to keep.

## Where the saves are

| System | Folder |
|---|---|
| Windows | `%APPDATA%\Tales of Twinmoor\saves\` (the Roaming application data) |
| Mac | `~/Library/Application Support/Tales of Twinmoor/saves/` |

The folder holds at most six files, one per kind of save, each written whole and then renamed
into place:

| File | Holds |
|---|---|
| `retroquest_save.json` | the quick save |
| `retroquest_save_meta.json` | the quick save's details |
| `retroquest_save_story.json` | the quick save's story so far |
| `retroquest_save_slots.json` | the eight numbered slots |
| `retroquest_named_saves.json` | the saves made under a name |
| `retroquest_autosave.json` | the autosave, written each time the player walks into a room |

Only the saves are there. The settings, the belt and the window's size stay on each computer.

The first start of a build with this folder moves any saves an older build kept into it.
The code is in `web/src/desktop/saveFiles.ts` (the folder and the files) and
`web/src/desktop/desktopStorage.ts` (which keys go there). The folder's name comes from the
game's name (`GAME_NAME`), so renaming the game moves the folder, and this page and Steamworks
must change with it.

The web game is not part of this: its saves stay in its browser.

## The demo's saves

The demo keeps its saves the same way in a folder of its own (`Tales of Twinmoor Demo/saves/`), and
a copy of its settings and tutorial switch in `Tales of Twinmoor Demo/settings/`. The full game
reads both on the same computer and never changes them: it offers the demo's saves beside its own,
and takes the settings over the first time it opens with none of its own
(`web/src/desktop/demoFiles.ts`).

## What to enter in Steamworks

In the Steamworks partner site, open the app, then **Application → Steam Cloud**:

1. **Byte quota per user**: `104857600` (100 MB). **Number of files allowed per user**: `10`.
   Six files are used, and each named save carries its story, so the quota leaves ample room.
2. Turn **Enable Auto-Cloud** on.
3. Under **Root Paths**, add one root:

   | Root | Subdirectory | Pattern | OS | Recursive |
   |---|---|---|---|---|
   | `WinAppDataRoaming` | `Tales of Twinmoor/saves` | `*.json` | All OSes | off |

4. Under **Root Overrides**, add one override, so the Mac finds the same files:

   | Original root | OS | New root | Add / replace path |
   |---|---|---|---|
   | `WinAppDataRoaming` | MacOS | `MacAppSupport` | none (the subdirectory stays `Tales of Twinmoor/saves`) |

5. Save, and **Publish** the change under **Publish → Prepare for Publishing**.

The pattern `*.json` leaves out a `*.json.tmp` file that is half written.

## Checking it

Make a save in the Steam build on one computer and quit. Then start the Steam build on another
computer signed in to the same Steam account: the save is in the load list and plays on from
where it was. A copy of the game run outside Steam (`npm run desktop`, or the packaged folder
opened directly) uses the same folder, but nothing syncs it.
