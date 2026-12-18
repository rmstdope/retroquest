# rq-spu1 — retrospective

## The bag-caption e2e test flakes on main

**What happened:** in the full Playwright run, `e2e/coverUps.spec.ts` › "no name lies over a bag picture's caption" failed: `[data-area-name="grandmother"]` was not found for 15 s after `showNames`. It failed 1 in 15 on the branch and 1 in 30 with `web/src` at `origin/main`.

**Why:** not established.

**Cost:** about 5 minutes to show it was not the change's.

**Prevent by:** a bug bead for the spec (`web/e2e/coverUps.spec.ts`, line 164): find why the names do not come up after `showNames`.

**Seen before:** `rq-v29l.10.md`, the same test, for another reason (a name still fading out).
