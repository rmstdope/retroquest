# rq-scqh — retrospective

- **Implementer:** Cyclops
- **Date:** 2026-12-06
- **PR:** #1462

## A tutorial e2e test was green locally and red twice in CI

**What happened.** `web/e2e/tutorial.spec.ts`, "the talking note rings the voice's name and dot
(phone)", timed out in CI and `ship` sent the bead back. It passed 15 of 15 locally with one worker.
With `--repeat-each=30 --workers=10` it failed on the branch (21 failures) and also with the
branch's `AreaPress.vue` change reverted to main's (19 failures).
**Why.** The test pressed a name in the picture before the name had come to rest. In a probe the
name moved from y 599 to y 429 shortly after the first note was up. In the failing runs the ring's
action lay under the tutorial note, which took the click.
**Cost.** One shipping round: a red pull request, a new producer session and a second CI run.
**Prevent by.** A new e2e test that presses something in the picture waits for it to rest first
(as `pressThing` in `tutorial.spec.ts` now does), and is run once under load
(`--repeat-each` with several workers) before the pull request.
**Seen before.** none found
