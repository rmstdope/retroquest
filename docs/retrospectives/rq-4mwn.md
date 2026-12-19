# rq-4mwn — retrospective

- **Implementer:** Storm
- **Date:** 2026-12-19
- **PR:** #1664

## The Playwright browser was gone from the shared cache partway through a session

**What happened.** A run of five e2e specs ended with 54 passed out of 78. The next run of the same
specs failed at launch: `chromium_headless_shell-1259` did not exist in
`~/Library/Caches/ms-playwright`, which held 1223 to 1255 only. `npx playwright install chromium`
in the tree fixed it, and all 78 passed.

**Why.** Not established. The likeliest cause is that an install in another tree, with another
Playwright version, removed the browser from the shared cache while the first run was going.

**Cost.** Two extra e2e runs, about 6 minutes.

**Prevent by.** A check before an e2e run in the fleet's gate: `npx playwright install chromium`
ahead of `npx playwright test` when trees can be on different Playwright versions.

**Seen before.** `docs/retrospectives/rq-79i0.md`: a missing browser after a version bump, where
the install hung. Here the install finished.
