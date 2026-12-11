/**
 * The timing of Lightning: the shape of one double flash and the uneven gaps
 * between flashes. Pure, so the scene only has to ask.
 */

/** How long one double flash lasts, in milliseconds: a little over half a second. */
export const FLASH_MS = 650
/** The least time between the starts of two flashes, in milliseconds, at any amount. */
export const MIN_GAP_MS = 1000
/** The shortest gap at amount 1, in milliseconds. */
const GAP_FROM_MS = 2000
/** The longest gap at amount 1, in milliseconds. */
const GAP_TO_MS = 6000

/** The envelope's corners: milliseconds into the flash, and how bright. A strike, a short dip, a second strike a little weaker, a fade. */
const CORNERS: readonly (readonly [number, number])[] = [
  [0, 0],
  [50, 1],
  [130, 0.25],
  [220, 0.8],
  [FLASH_MS, 0],
]

/** How bright a flash is `ms` milliseconds after it began, 0 to 1; 0 before it and after it. */
export function lightningEnvelope(ms: number): number {
  if (ms <= 0 || ms >= FLASH_MS) return 0
  for (let i = 1; i < CORNERS.length; i++) {
    const [t1, v1] = CORNERS[i]
    if (ms <= t1) {
      const [t0, v0] = CORNERS[i - 1]
      return v0 + ((v1 - v0) * (ms - t0)) / (t1 - t0)
    }
  }
  return 0
}

/**
 * The time to the next flash in milliseconds: `roll` (0 to 1) picks a gap
 * between 2 and 6 seconds, shortened by `amount` but never under a second;
 * never (Infinity) at amount 0.
 */
export function flashGapMs(amount: number, roll: number): number {
  if (amount <= 0) return Infinity
  const gap = (GAP_FROM_MS + roll * (GAP_TO_MS - GAP_FROM_MS)) / amount
  return Math.max(MIN_GAP_MS, gap)
}
