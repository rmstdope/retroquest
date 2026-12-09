# rq-mfmu.2: full screen could not be checked on a locked Mac

**What happened.** The desktop smoke (Playwright's Electron driver) reported `isFullScreen() === false` after `setFullScreen(true)`, with no error. A bare Electron window behaved the same.

**Why.** The Mac's screen was locked (`ioreg -n Root -d1 -a` shows `CGSSessionScreenIsLocked`). That macOS refuses the transition then is inferred from the two together.

**Cost.** A few minutes of diagnosis, and the bead shipped with the full-screen switch unverified on a real screen.

**Prevent by.** Check `CGSSessionScreenIsLocked` before a desktop smoke that depends on full screen; leave that check to the verifier when it is set.

**Seen before.** No.

## One e2e test red in the worktree, green in a clone of the same commit

**What happened:** after the rebase, `e2e/roomMotion.spec.ts` ("with the device asking for less
motion…") failed every time in this worktree (`img.lq-pic-in` never appeared), and passed twice in a
fresh clone of the same commit, as did main.

**Why:** not established.

**Cost:** about ten minutes of reruns and a clone with its own `npm ci`.

**Prevent by:** when an e2e red touches nothing in the diff, run that spec in a fresh clone of the
branch's head before looking for a cause in the code.

**Seen before:** not found.
