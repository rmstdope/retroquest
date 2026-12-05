# rq-dg4q.3 — retrospective

- **Implementer:** Storm
- **Date:** 2026-12-05
- **PR:** #1459

## roomMotion.spec.ts:27 failed once in a full local run

**What happened.** In a full `npx playwright test` run, "the cottage picture drifts with movement
over it" found no `.lq-drift.lq-drift-on` within 15 s. It passed on rerun with the tutorial spec.
**Why.** Not established.
**Cost.** One extra targeted run.
**Prevent by.** A Testing bead on `web/e2e/roomMotion.spec.ts`; it has now been seen more than once.
**Seen before.** rq-ir2c, rq-zo5b, rq-c09g.

## The review packet was not pasted into the reviewer's prompt

**What happened.** The packet was 41 KB, under the 50,000 bytes at which `produce-bead` says to
paste it. The reviewer was given the unedited file's path instead.
**Why.** A prompt is typed out by the producer, so pasting means rewriting the whole packet with
the risk of altering it.
**Cost.** None here.
**Prevent by.** `produce-bead`, *The review loop*: hand over the saved file's path at any size.
**Seen before.** rq-ir2c.
