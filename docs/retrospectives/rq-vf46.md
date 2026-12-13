# rq-vf46 — retrospective

- **Implementer:** Cyclops
- **Date:** 2026-12-13
- **PR:** #1614

## The Axis guard refused commands the produce-bead skill itself writes with variables and `$(...)`

**What happened.** Two read-only loops over the kinds (`for f in …; do … $f.ts; done`) were
refused at the start of the build, and after the review a command that pushed and posted the
review comment with `sha="$(git rev-parse HEAD)"` was refused as a whole, so nothing in it ran:
"Dynamic shell argument cannot be resolved safely". Each passed rewritten with literal paths and
a literal sha.
**Why.** The guard refuses shell variables and substitutions it cannot resolve. The command
blocks in `produce-bead` use both, and nothing a producer reads at the start says so:
`.cerebro/traps.md` has no entry.
**Cost.** Three refused calls, a few minutes.
**Prevent by.** A trap in `.cerebro/traps.md`: give Bash literal paths and literal shas, one
read of `git rev-parse HEAD` first where a later command needs it.
**Seen before.** `rq-x8ku`, which proposed the same trap.
