# rq-oy3x — a table of classes hit an import cycle the plan had ruled out

## What happened
Act I's `ROAD_LEADS` table was changed to hold six quest classes. The plan said there was no import cycle because no quest file imports `GameMap`. Three of them reach it transitively (through `AbandonedShed` and `MysteriousBox`), so loading one of them first left its table entry `undefined` and `unstartedLeads` threw. All unit tests, the type check, lint and the build passed; only the cold review found it.

## Why
The plan checked direct imports only. Entering through `Act1`, as the game and nearly every test do, hides the cycle.

## Cost
One extra increment and a second gate run.

## Prevent by
In a plan that moves a class reference to module level (a table, a constant) in an act, a test that loads each referenced module first in a fresh registry, as `web/src/act1/items/GameMap.loadOrder.test.ts` does; or keep the reference inside a function.

## Seen before
No.
