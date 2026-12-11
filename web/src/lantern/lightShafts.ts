/**
 * The timing and colour of Light shafts: how a beam breathes, where its
 * streaks drift and how a pane's colour is lifted into light. Pure, so the
 * scene only has to ask.
 */

/** One breath of a beam at Speed 1, in milliseconds. */
export const BREATH_MS = 6000
/** How long a streak takes to cross the beam at Speed 1, in milliseconds. */
export const CROSS_MS = 14000
/** How many fainter streaks drift across each beam. */
export const STREAK_COUNT = 3
/** How dim a beam gets at the bottom of a breath, against 1 at its brightest. */
const DIM_LEVEL = 0.4
/** How far, across the beam, a streak is felt, as a fraction of the beam's width. */
const STREAK_HALF_WIDTH = 0.07
/** How far from the beam's sides a streak fades out, as a fraction of its width. */
const SIDE_MARGIN = 0.12
/** How far a colour is lifted towards white. */
const LIFT = 0.45

/** A colour as red, green and blue, each 0 to 255. */
export type Rgb = [number, number, number]

/** How bright a beam is `clock` milliseconds in at `speed`, from `DIM_LEVEL` to 1; `phase` (radians) puts one beam out of step with another. */
export function breathLevel(
  clock: number,
  speed: number,
  phase: number,
): number {
  const wave =
    0.5 + 0.5 * Math.sin((2 * Math.PI * clock * speed) / BREATH_MS + phase)
  return DIM_LEVEL + (1 - DIM_LEVEL) * wave
}

/** Where each streak is across the beam (0 left to 1 right) `clock` milliseconds in at `speed`: evenly spread, all drifting the same way. */
export function streakCentres(
  clock: number,
  speed: number,
  phase: number,
): number[] {
  const drift = (clock * speed) / CROSS_MS + phase
  return Array.from(
    { length: STREAK_COUNT },
    (_, i) => (((drift + i / STREAK_COUNT) % 1) + 1) % 1,
  )
}

/** How strongly the streaks lift the beam at `fraction` across it, 0 to 1: the strongest streak there, faded out towards the beam's sides. */
export function streakBoost(
  fraction: number,
  centres: readonly number[],
): number {
  const side = Math.min(1, Math.min(fraction, 1 - fraction) / SIDE_MARGIN)
  let best = 0
  for (const c of centres) {
    const d = Math.abs(fraction - c) / STREAK_HALF_WIDTH
    best = Math.max(best, Math.max(0, 1 - d))
  }
  // A streak sitting on a side fades with it.
  const sideOfStreak = (c: number): number =>
    Math.min(1, Math.min(c, 1 - c) / SIDE_MARGIN)
  const nearest = centres.reduce((a, b) =>
    Math.abs(fraction - a) <= Math.abs(fraction - b) ? a : b,
  )
  return best * Math.min(side, sideOfStreak(nearest))
}

/** `colour` lifted towards white, so the beam brightens the picture instead of darkening it. */
export function liftTowardsLight(colour: Rgb): Rgb {
  return colour.map((v) => Math.round(v + (255 - v) * LIFT)) as Rgb
}
