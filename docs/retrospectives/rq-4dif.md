# rq-4dif — a spec outside the plan's two went red in CI, and hid a real defect

## What happened
The plan validated with `areaNames.spec.ts` and `pressRing.spec.ts` only. CI's web-e2e (shard 3) went red in `tutorial.spec.ts`: every `locator.click()` on a `.lq-area-name` timed out. That was by design, since a name over its own thing now leaves for the pointer and stops matching the locator. One of those failures was not a test artefact, though. The Dream's voice is figureless, its box being the whole picture, so its name left for the pointer anywhere in the picture, and a mouse could never press it. Its own press box takes no pointer, so the press landed on nothing.

## Why
The plan listed the specs that test names, not every spec that presses a name. `grep -rn "area-name" web/e2e/` would have found `tutorial.spec.ts`. The figureless case was not in the acceptance, the plan or the first review, because none of them looked at `isFigureless`.

## Cost
One send-back from `ship` (one CI fix attempt), and a second review round.

## Prevent by
In the plan's *Validation*, a bead that changes what an element under the pointer is, or whether it stays where a click lands, lists every e2e spec that grep finds clicking that element (`grep -rn "<selector>" web/e2e/`), not only the specs named after the feature. A change to pointer naming in `AreaNames.vue` checks `isFigureless` areas (`web/src/lantern/roomAreas.ts`) as their own case.

## Seen before
rq-lt3i and rq-yjh6: e2e specs outside the ones run locally went red in CI. This is the same class.
