# rq-e4ha.4 — retrospective

## A new `DesktopShell` method broke an e2e stub the type check never sees

**What happened:** The bead added a required `noteSpells` to `DesktopShell` and called it from `refreshPanels`. `vue-tsc` flagged the unit-test fake (`src/testing/fakeShell.ts`), which was fixed, and the fast gate went green. `web/e2e/menu.spec.ts` builds its own `window.desktopShell` in `stubDesktopShell`, without the new method, so the page threw on start ("could not start") and both desktop-game e2e tests timed out. The review sub-agent found it by running those tests.

**Why:** `web/tsconfig.json` includes only `src/**`, so nothing type-checks `web/e2e/`; the stub there is an untyped copy of the interface. The plan had said no Playwright test was affected, and `gate_fast` runs no Playwright.

**Cost:** One review round and a full gate rerun (about 12 minutes of Playwright). CI would otherwise have gone red.

**Prevent by:** Have `stubDesktopShell` in `web/e2e/menu.spec.ts` declare its object as `DesktopShell` (an `import type` from `src/desktop/shell`) and bring `e2e/**/*.ts` into a type-checked config, so a change to the interface fails `vue-tsc` there too. Until then, a change to `DesktopShell` should run `npx playwright test e2e/menu.spec.ts -g "desktop game"` before the PR.

**Seen before:** No.
