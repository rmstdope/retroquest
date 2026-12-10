# rq-lrmj: the bead's "narrowest phones" cannot be played upright

## An upright touch viewport stalled `toTheCottage` until the 30-second test timeout, with no error naming why

**What happened**: The bead asked for press ring tests "at the narrowest phones, 280 and 320 pixels wide", from the drawing `docs/ui/rq-o6lp-narrow.html`. The first e2e set `hasTouch: true, isMobile: true` at 280×640, as the existing sideways-phone test does. The run hung in `toTheCottage` until the test timed out, with no locator in the call log. `hasTouch` alone did the same. The page snapshot showed why: the "Turn your phone on its side" dialog (PHN-2), with the Start and chapter dialogs still behind it. On a touch phone the ring is never shown at these widths. They can be reached only in a narrow window without touch, so the test runs there.

**Why**: The drawing comes from before upright phones were sent to the turn-sideways page, and the bead was filed from the drawing as `ux:none`. `toTheCottage` waits on steps that never come while that page is up, and it has no check that would fail fast with the reason.

**Cost**: About 10 minutes and three 30-second e2e runs before the snapshot gave the reason.

**Prevent by**: `toTheCottage` in `web/e2e/fixtures.ts` could fail at once, naming the cause, when the "Turn your phone on its side" dialog is visible. A bead that names phone widths in portrait could also say whether it means a touch phone (which is refused upright, PHN-2) or a narrow window.

**Seen before**: Nothing like it in `docs/retrospectives/`.
