# rq-0upf — retrospective

- **Producer:** Storm
- **Date:** 2026-12-24
- **PR:** #1680

## A second red test on the same Dependabot branch was found only by the reviewer

**What happened.** The bead named one failing check, `web-e2e (1/3)` (run 51372731846,
`belt.spec.ts`). Dependabot then rebased the branch, and the run on the rebased head (51494304157)
failed `web-e2e (3/3)` on `startFade.spec.ts`. The producer fixed the first, saw all checks pass
on its own head and handed the diff to review; the reviewer found the second.
**Why.** The producer read the run the bead named and never listed the branch's later runs, though
the rejected push had shown that the branch had moved.
**Cost.** One extra round of fix, gate and push.
**Prevent by.** In `skills/fix-bug`, *A bead that names a Dependabot pull request*: before fixing,
list every run on the branch (`gh run list --branch <branch>`) and treat each red one as part of
the bug.
**Seen before.** None found.
