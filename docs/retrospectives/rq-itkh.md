# rq-itkh: under fake timers, a second Vue listener on the path swallows a dispatched key

## Under a frozen clock, Vue skipped the dialog's Escape handler

**What happened.** I added a `@keydown` to an element inside the bigger map's `LanternDialog`. Then `LanternLayout.look.test.ts` failed: a dispatched Escape no longer closed the map. Tracing the event showed it bubbling through every ancestor, unprevented, but the dialog's own Vue `@keydown` on the panel never ran. In a real browser (the e2e test) Escape still worked.

**Why.** Vue's event invoker stamps each event with `_vts = Date.now()` at the first Vue handler it meets. Every later Vue handler on the path skips the event when `_vts <= invoker.attached`, a guard against handlers attached during the same dispatch. `vi.useFakeTimers()` freezes `Date.now()`, so when no time has passed since mount, the stamp equals every handler's attach time. The first Vue listener on the path then wins, and all the others are skipped. Before the change, focus sat on a plain button with no Vue keydown of its own, so the panel's handler was the first one.

**Cost.** About 20 minutes of tracing (console output is hidden for passing tests, so I had to assert to see values), plus a test workaround that the review fix later made unneeded.

**Prevent by.** In `docs/typescript-porting-guide.md` (or wherever the Vue test conventions live), note this: under `vi.useFakeTimers()`, advance the clock (`await vi.advanceTimersByTimeAsync(1)`) after mounting and before dispatching DOM events that must reach more than one Vue listener on their path. Or put a component's extra key listener on its root, above the dialog's own handler, as this bead ended up doing.

**Seen before.** No. rq-gq40 and rq-4kvu deal with fake timers, but not with Vue's `_vts` check.
