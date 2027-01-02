# rq-nki9: a finish button wrapped on Linux only

## What happened
Dependabot's DM Sans 6.0.0 failed `e2e/lantern.spec.ts`, "the finish question at 1440px", in CI.
The same test passed on macOS with the same font: "Finish without saving" measured 147.1px in a
149px content box there, and wrapped on the Linux runner.

## Why
Linux draws the same web font a few pixels wider than macOS. The test counted lines, so it saw
nothing until the label had already run out of room.

## Cost
No local reproduction of the red check (the Docker daemon was not running); the fix needed a new
measurement before it had a failing test.

## Prevent by
In a browser test that says a label fits on one line, also assert its spare width, as the finish
question test now does.

## Seen before
rq-riv9 and rq-arq9: layout that differs between a laptop's fonts and the runner's.
