# rq-an1p.2 — retrospective

- **Implementer:** Cyclops
- **Date:** 2027-01-02
- **PR:** #1734

## The Axis guard refused a `sed` edit with a pattern in it, and the gate's start command

**What happened.** A command holding a `sed` edit (`^\(\s*\)…`) and two reads was refused twice
with "Axis guard could not safely evaluate this call: Pattern syntax error near position 141:
invalid range pattern". The message said not to work around it, so the producer asked the navigator
and waited, about 19 minutes. The same work then went through Read and Edit. Later the
`nohup … & echo $!` form that `produce-bead`, *Waiting, without ending your run*, gives for a long
gate was refused ("Dynamic shell argument cannot be resolved safely"); a script file run with
literal paths passed.
**Why.** For the first, not established; the `sed` pattern is the likely cause. The second is the
guard's command analysis, which refuses `$!` and `$?`.
**Cost.** About 19 minutes waiting and one question to the navigator.
**Prevent by.** In `produce-bead`, give the long-gate form as a script file plus
`run_in_background`, with no shell variable on the command line, and say in the builders' notes to
edit files with Edit rather than `sed`.
**Seen before.** rq-6qia, rq-vf46, rq-x8ku.

## A test that played a whole act per case passed alone and timed out in the gate

**What happened.** `useGameStore.fromDemo.test.ts` played Act I to its end in each of three cases.
Run by itself it passed; in the full run one case took 5.7 s and failed on the 5 s limit, so the
gate ran twice.
**Why.** The golden path was replayed in every case instead of once for the file.
**Cost.** One full gate run.
**Prevent by.** In a store test that needs a finished act, play it in `beforeAll` and copy the
saves into each case, as that file now does.
**Seen before.** none found
