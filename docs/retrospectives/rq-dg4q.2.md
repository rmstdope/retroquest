# rq-dg4q.2

## Picture specs fail after questNews.spec in a local Playwright run

**What happened.** Three full local runs each ended with one or two failures in `roomMotion.spec.ts`, `roomPatches.spec.ts` or `cardClick.spec.ts`: the stood-in cottage picture or its patch never appeared (15 s timeout). Each passes alone. `npx playwright test e2e/questNews.spec.ts e2e/roomMotion.spec.ts e2e/roomPatches.spec.ts` reproduces it, also with `origin/main`'s `src` and `e2e`. CI on `main` was green.

**Why.** Not established.

**Cost.** About an hour: three full browser runs (12 minutes each) and the runs to narrow it down.

**Prevent by.** A bug bead to find why those specs fail after `questNews.spec` with one worker (`playwright.config.ts` runs one locally, four in CI).

**Seen before.** rq-vjbs (flaky CI tests, closed) is the nearest; not this symptom.
