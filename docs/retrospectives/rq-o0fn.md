# rq-o0fn

## A test that "filled the bag" drew a bag with one picture in it

**What happened:** The first reproduction, built on the rq-vwdz setup, passed against the bug. That setup set `bagEntries` and `spellEntries` to sixteen and seven names, but the belt draws from `rawInventory` and `rawSpells`, so the strap stayed one picture wide and lay nowhere near the ring.

**Why:** `bagEntries` feeds the ring's choices and `rawInventory` the pictures. Setting one in the game store does not set the other.

**Cost:** One extra e2e run, about three minutes.

**Prevent by:** `fillBagAndSpells` in `web/e2e/belt.spec.ts` now sets both and waits for the sixteen pictures; use it rather than writing the store by hand.

**Seen before:** not found.

## The reviewer's preview server blocked the producer's test run

**What happened:** After the review sub-agent reported, its own Playwright run was still going in the producer's worktree. `vite preview` then refused to start a second server there ("Found another Vite preview process for this project"). Stopping its run left a preview and a dev server behind until they were killed by pid.

**Why:** The sub-agent ran the full Playwright suite in the live worktree, and killing the Playwright process directly does not stop its servers.

**Cost:** One failed run and a few minutes.

**Prevent by:** A line in `.cerebro/cerebro/agents/review-subagent.md`: no server or suite left running when it reports.

**Seen before:** not found.
