# rq-m4tu — retrospective

- **Implementer:** Wolverine
- **Date:** 2026-12-12
- **PR:** #1600

## The cottage picture specs failed in three of four full gate runs

**What happened.** `e2e/roomMotion.spec.ts` (:27, :46) and `e2e/roomPatches.spec.ts:9` failed in
full runs: the room picture was not up within 15 s. Repeated 30 times each
(`--repeat-each 30`), main at 75e6e844 failed 10 of 90 and this branch 2 of 90, at load
averages of 8 to 14.

**Why.** Not established. All three reach the cottage through `toTheCottage`
(`web/e2e/fixtures.ts`), and it fails on main without this bead's change.

**Cost.** Two extra full gate runs of about 12 minutes each, and a clone of main to compare.

**Prevent by.** A Testing bead on `toTheCottage` in `web/e2e/fixtures.ts`: the flake now
reproduces on main with `--repeat-each 30`, so it can be worked.

**Seen before.** `rq-c09g`, `rq-ir2c`, `rq-zo5b`, `rq-mfmu.2`.
