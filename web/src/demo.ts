/**
 * Whether this build is the demo, which holds Act I only. The value is fixed
 * when the game is built (`vite build --mode demo`).
 */

/** True in the demo build. A test mocks this to play the demo. */
export function isDemo(): boolean {
  return __DEMO__
}
