# rq-7lyw

## The fix was already written, in another bead's unmerged pull request

**What happened.** rq-7lyw and rq-11t0 had one cause. rq-11t0's fix (#1491) had been sent back from shipping for its own e2e timing out, so it was on no branch this bead started from, and the startup brief did not show it. This bead shipped the same `LanternLayout.vue` change.

**Why.** Beads suspected to share a cause were left separately assignable, with nothing to hold one while another's fix was in flight.

**Cost.** Little time; two pull requests with the same change, and a conflict left for rq-11t0 in `LanternLayout.belt.test.ts`.

**Prevent by.** When filing beads that may share a cause, a dependency between them (`bd dep add`), so only one is handed out first.

**Seen before.** Not found in `docs/retrospectives/`.
