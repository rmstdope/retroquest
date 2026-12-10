# rq-f1ri — the agreed mockup drew the Quit dialog as one row; the real dialog is two lines

**What happened.** The acceptance, and `docs/ui/rq-f1ri-states.html`, describe the Quit dialog as
"Save and quit · Quit without saving · Cancel in a row" with the key line left at "← → move". The
dialog's CSS (`.lq-quit-buttons`: flex, wrap, `flex: 1 1 140px` in a narrow pane) draws it on two
lines at every size measured (1280×800, 1280×300, 390×800): two buttons, then Cancel full width.
The ring starts on Cancel, so under the agreed rule (arrows follow the layout on screen) ← did
nothing there and the key line was wrong. It surfaced only when the full Playwright run failed
`menuKeys.spec.ts` (the unit tests had mocked rects drawn after the mockup).

**Why.** The mockup was drawn from the description of the dialog, not measured from the running
dialog; the unit tests' mocked layouts were copied from the mockup, so they agreed with it.

**Cost.** A full e2e run (~12 min) to find it, a probe spec to measure the real layouts, a question
to the navigator (answered: follow the two lines, key line "↑ ↓ ← → move"), and a rework of the
Quit tests and key line.

**Prevent by.** For a bead whose rule depends on where things are drawn, the producer measures the
real layout of every menu named in the acceptance (a throwaway Playwright probe printing each
choice's `getBoundingClientRect`) before writing the mocked-rect unit tests, and builds the mocks
from those measurements. Equally, the UX stage (`agree-experience`) could measure a dialog's live
layout before drawing it in a states page.

**Seen before.** No.
