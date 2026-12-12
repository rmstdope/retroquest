# rq-x8ku — retrospective

- **Implementer:** Cyclops
- **Date:** 2026-12-12
- **PR:** #1604

## The Axis guard blocked a command that only wrote and checked files in the worktree

**What happened.** A Bash command (a heredoc writing `kinds/clouds.ts`, a `sed` on a doc comment, a
Python edit of one test, then prettier, vitest, tsc and eslint) was blocked twice with "Axis guard
could not safely evaluate this call: Pattern syntax error near position 126: recursive wildcards
must form a single path component". The navigator was asked, and said to use the Write and Edit
tools. A later `until` loop reading a task's output file through a shell variable was blocked too
("Dynamic shell argument cannot be resolved safely"), and passed rewritten with a literal path.
**Why.** For the first, not established; the `sed` pattern holding `/**` is a guess. For the
second, the guard says it refuses shell variables it cannot resolve.
**Cost.** A wait for the navigator in the middle of the build.
**Prevent by.** A trap in `.cerebro/traps.md`: write and edit files with the Write and Edit tools,
not heredocs or `sed`, and give Bash literal paths.
**Seen before.** None found.

## A build run beside the end-to-end suite failed one of its tests

**What happened.** `npx playwright test` outlasted the tool call and went on in the background.
`npm run build` was started in the same response, and `tutorial.spec.ts` (tall) then timed out
waiting for the Start button. The spec alone passed 10 of 10.
**Why.** Likely, not proven: the suite serves `web/dist` with `vite preview`, and the second build
rewrote it under the running tests.
**Cost.** A rerun, and a gate that is green only across two runs.
**Prevent by.** A line in `CLAUDE.md`, *Pre-merge Checklist*: never run `npm run build` while the
e2e suite is running; the suite builds for itself.
**Seen before.** None found.
