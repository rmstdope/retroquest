# rq-p8md: a desktop smoke from a checkout would use the player's own saves

- **Implementer:** Cyclops
- **Date:** 2026-12-13
- **PR:** #1619

## Driving the built desktop app for screenshots touches the real app's data

**What happened.** Screenshots of the desktop app were taken with Playwright's Electron driver on
`dist-desktop/main.js`. Run as it is, that app keeps its saves in
`appData/RetroQuest/saves` (`web/src/desktop/saveFiles.ts`), the folder the installed game uses,
starts full screen on a first start and plays sound. `--user-data-dir` does not move the saves,
since they hang off `appData`, not `userData`. A wrapper entry script that calls `app.setPath` for
both, appends `mute-audio`, pre-writes `window.json` and then imports `main.js` avoided all three.
Separately, `app.close()` never returned after the last screenshot, and the background task had to
be stopped.

**Why.** The saves path is deliberate. Why the close hung is not established.

**Cost.** A few minutes to work out the isolation, and a five-minute wait on the hung close.

**Prevent by.** A documented or scripted way to launch the built desktop app against a scratch
folder (an environment variable read in `web/src/desktop/main.ts`, or a note in `web/README.md`
with the wrapper), so a verification run cannot write into a player's saves.

**Seen before.** `rq-mfmu.2` drove the same app with Playwright (a different problem: full screen
on a locked Mac).
