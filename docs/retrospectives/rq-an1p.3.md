# rq-an1p.3: the bead builds on a step that was never built

## What happened

The description says the demo reaches a Steam branch "as the full game's packaged release already
reaches one (rq-mfmu.7)". rq-mfmu.7 is closed with the reason "Dropped from rq-mfmu in its design
session" and carries `verification:passed`. The repository has no upload step for the full game.

## Why

The label on a dropped bead reads as shipped work. How it got that label was not established.

## Cost

A search to prove the step did not exist. The full game still has no upload step.

## Prevent by

In `write-bead`, check the close reason of any bead cited as already done. A bead closed as dropped
should be marked `verification=not-needed`, not `passed`.

## Seen before

Not found in `docs/retrospectives/`.
