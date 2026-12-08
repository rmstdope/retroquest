# rq-mfmu.2: full screen could not be checked on a locked Mac

**What happened.** The desktop smoke (Playwright's Electron driver) reported `isFullScreen() === false` after `setFullScreen(true)`, with no error. A bare Electron window behaved the same.

**Why.** The Mac's screen was locked (`ioreg -n Root -d1 -a` shows `CGSSessionScreenIsLocked`). That macOS refuses the transition then is inferred from the two together.

**Cost.** A few minutes of diagnosis, and the bead shipped with the full-screen switch unverified on a real screen.

**Prevent by.** Check `CGSSessionScreenIsLocked` before a desktop smoke that depends on full screen; leave that check to the verifier when it is set.

**Seen before.** No.
