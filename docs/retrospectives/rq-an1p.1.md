# rq-an1p.1 — retrospective

- **Implementer:** Storm
- **Date:** 2027-01-02
- **PR:** #1731

## The agreed experience asked for Tab, which the game blocks everywhere

**What happened.** Acceptance item 7 said the last page's buttons are reached with Tab and the
arrows. `useNoTabWalk` (rq-6xdd) prevents Tab across the whole game. The build followed the code
without noticing the difference, and the DemoEndPage test checked only the arrows; the review found
it, and the navigator kept the rule.
**Why.** The acceptance was written as the usual keyboard wording, against a standing decision that
it did not mention. The producer did not check each keyboard line of the acceptance with a test.
**Cost.** One question to the navigator after the review.
**Prevent by.** In `agree-experience`, a check under the keyboard states: the game has no Tab walk
(rq-6xdd), so a record names arrows, Enter and Escape, and Tab only as a deliberate exception.
**Seen before.** none found
