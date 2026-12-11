# rq-e4ha.1 — retrospective

## `asar extract-file` overwrote a tracked file in the worktree

**What happened:** While checking the packaged Steam copy, the review sub-agent ran `npx asar extract-file app.asar package.json` from `web/`. The command writes the extracted file into the current directory under its own name, so it silently replaced the worktree's `web/package.json` with the packaged app's manifest. The sub-agent noticed and restored it with `git checkout -- web/package.json`.

**Why:** `asar extract-file` takes no output path; it always writes to the working directory. The packaged manifest has the same name as the project's own.

**Cost:** Little this time, because the sub-agent noticed. Had it not, the review would have left a dirty tree, and a later commit could have shipped the packaged manifest in place of `web/package.json`.

**Prevent by:** Read a packaged file without extracting it into the tree, e.g. `node -e "console.log(require('@electron/asar').extractFile('<app.asar>','package.json').toString())"`, or run `asar extract-file` only from a scratch directory. A line on this under the packaging section of `web/README.md`, or in the review sub-agent's guidance on checking packaged builds, would carry it.

**Seen before:** No.
