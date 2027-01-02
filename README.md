# Tales of Twinmoor: Wardens of the Dawn

Welcome to Tales of Twinmoor: Wardens of the Dawn, a retro inspired text adventure game, built with AI!

## How to Play

### Starting the game

Tales of Twinmoor is played as a desktop program (below), which is its main target, or in a browser on a laptop or computer. Phones and tablets are not supported. From a checkout, to play in the browser:

```bash
npm install --prefix web
npm run dev
```

This opens the game at `http://localhost:5173`. The game engine and all acts are TypeScript (see `web/README.md`); they started out in Python and were ported in October 2026 (`docs/typescript-engine-plan.md`).

### The desktop game (Mac and Windows)

The same game also runs in its own window as a desktop program (Electron). Saves, and whether the window was left full screen or at what size, are kept in the `Tales of Twinmoor` folder of the system's application data, so they stay between launches.

To build and start it from a checkout, on a Mac or on Windows:

```bash
npm install --prefix web
npm run desktop --prefix web
```

Nothing is installed or packaged; the first run downloads Electron.

To package a copy to hand out or upload to Steam as a depot:

| Command | Builds | Where |
|---|---|---|
| `npm run desktop:mac --prefix web` | The Mac app, for Apple-chip and Intel Macs in one. Only works on a Mac. | `web/dist-desktop/mac/Tales of Twinmoor/` |
| `npm run desktop:windows --prefix web` | The 64-bit Windows program, with everything it needs beside it and no installer. Works on Windows or from a Mac. | `web/dist-desktop/windows/Tales of Twinmoor/` |

These copies know nothing of Steam. The copy uploaded to Steam is packaged with the game's Steam App ID, which makes it connect to Steam when Steam starts it, and makes Steam start it again when it is opened any other way:

```bash
STEAM_APP_ID=<the game's App ID> npm run desktop:mac --prefix web
STEAM_APP_ID=<the game's App ID> npm run desktop:windows --prefix web
```

The first run of each downloads Electron for that platform. To play a packaged copy, open `Tales of Twinmoor.app` on the Mac, or run `Tales of Twinmoor.exe` on Windows.

#### The demo

The demo holds Act I only, is named **Tales of Twinmoor Demo**, keeps its own saves and ends on a page that opens the full game's store page in Steam. The full game on the same computer offers the demo's saves beside its own and goes on from them. `npm run demo --prefix web` builds and starts it; `npm run demo:mac` and `npm run demo:windows` package it into a `Tales of Twinmoor Demo` folder beside the full game's. Its Steam copy needs both the demo's own App ID and the full game's, and is refused without the second:

```bash
STEAM_APP_ID=<the demo's App ID> FULL_GAME_STEAM_APP_ID=<the full game's App ID> npm run demo:mac --prefix web
```

Without `FULL_GAME_STEAM_APP_ID` a copy says that Steam could not be opened.

To put the demo on Steam, `STEAM_ACCOUNT=<account> npm run demo:upload --prefix web` packages both copies and uploads them to a beta branch; [docs/steam-demo.md](docs/steam-demo.md) says what to enter in Steamworks first.

Steam Cloud carries the desktop game's saves between a player's computers; [docs/steam-cloud.md](docs/steam-cloud.md) says where they are kept and what to enter in Steamworks.

The Steam copy unlocks Steam achievements; [docs/steam-achievements.md](docs/steam-achievements.md) lists them and says what to enter in Steamworks.

You do not have to build them yourself: every CI run of `main` offers `Tales-of-Twinmoor-<version>-Mac.zip` and `Tales-of-Twinmoor-<version>-Windows.zip` on the run's page for 90 days.

Neither copy is signed, so the first launch is stopped by the system:

- **Mac:** right-click the app and choose **Open**, or allow it under **System Settings › Privacy & Security** (**Open Anyway**).
- **Windows:** in the SmartScreen dialog choose **More info**, then **Run anyway**.

### Commands

The game supports a variety of commands to navigate and interact with the world. However, the only command you will need to use to complete the game is:

```
help
```

This command will show you the list of all available commands in the game. You can also use the `?` command as a shortcut for `help`.

### Found issues?
Write an issue on GitHub

### Got stuck?
Look at the design files to see how to actually move forward or write an issue if you believe something is amiss.
