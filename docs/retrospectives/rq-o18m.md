# rq-o18m — retrospective

- **Implementer:** Storm
- **Date:** 2026-12-10
- **PR:** #1539

## A press with `page.mouse.click` on a picture thing opened nothing about 1 run in 4

**What happened.** `e2e/cardClick.spec.ts` ('a card waits under the mouse…') failed 3 of 12 local
runs (`--repeat-each=6`) on unchanged main: `getByRole('menu')` never showed. The click reached
Grandmother's mark, un-prevented, but the mark's `@click` never ran. Console traces in the source
shifted the timing until every run passed. Traces pushed to a `window` array, read back with a
MutationObserver, caught the failure.

**Why.** `page.mouse.click` moves and presses in one go. The move brings the picture's names up
(`bumpNames` on pointermove), and that mounts the mark under the pointer. The picture's
`@click.capture` (`onPicturePressStart`) is a Vue listener, so it stamps the click with `_vts`
first. When the mark was mounted in that same millisecond, Vue's invoker drops the event at the
mark (`e._vts <= invoker.attached`). The trace showed the mark's `onClick` attached at exactly the
click's millisecond in every failing run, and 1–3 ms before it in every passing one.

**Cost.** About an hour and a half of repeated 20–25-run Playwright batches to catch it.

**Prevent by.** In `web/e2e/`, a press on something the pointer's own arrival brings up (a picture
thing's mark, a name) moves first, waits for that element to be visible, then clicks. A shared
e2e fixture for "press a thing on the picture" would put that in one place. The same pattern is
still open in other specs (`e2e/belt.spec.ts:129`, `e2e/pressRing.spec.ts:188`, per the review).
To trace a race like this, write to a `window` array rather than `console.log`.

**Seen before.** None found; rq-n0mb is the other race in this file (a button remade between two
reads), not this one.
