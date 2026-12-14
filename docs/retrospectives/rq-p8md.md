# rq-p8md — retrospective

- **Implementer:** Cyclops
- **Date:** 2026-12-14
- **PR:** the rework after #1619

## The bead failed verification on two things its validation had not looked at

**What happened.** After #1619 the navigator failed the bead in the desktop app: "black bars" in a
wide window, and the picture gone in a very wide one. The strips were painted, at 45% brightness,
which on a dark painting reads as black; the picture was gone because a window under 520 px tall
switches to the text page. Both showed at once in the built desktop app.

**Why.** The strips were judged on one mid-bright room, and no shape in the plan was a short window:
21:9 and 32:9 were tried only at heights of 720 px and more.

**Cost.** A failed verification and a second pass.

**Prevent by.** A step in `.claude/skills/verify-retroquest` and in a plan's *Validation* for a
layout change: look in the darkest room of the act (The Dream), and at a window under 520 px tall.

**Seen before.** none found.

## The desktop test instance left a folder that the content-exclusion guard cannot read

**What happened.** The built desktop app was driven with Playwright's `_electron.launch`, with its
user data redirected into the session's scratchpad. `app.close()` never returned, so the process had
to be killed. A later command that removed that user data folder was refused: the guard could not
evaluate the broken symlink `SingletonCookie` Chromium leaves there.

**Why.** Chromium's singleton files are symlinks that point at nothing on disk. Why `app.close()`
hangs was not established.

**Cost.** One refused command; the desktop screenshots were not retaken after the fix.

**Prevent by.** A note in `.cerebro/traps.md`: give each desktop test run a new user data folder,
never name an old one in a command, and end the run with `app.process().kill()`.

**Seen before.** none found.

## A talking figure that leaves can throw when its picture loads late

**What happened.** The browser suite's dev server logged `TypeError: Cannot read properties of null
(reading 'src')` from `web/src/components/lantern/StageFigure.vue` (`@load="$emit('load',
figure.src)"`). No test failed on it. This bead does not touch the file.

**Why.** From the stack, the `load` of the image fired while its `Transition` was leaving and
`figure` was already null. Not reproduced.

**Cost.** A few minutes to rule out this change.

**Prevent by.** A bug bead for `StageFigure.vue`.

**Seen before.** none found.
