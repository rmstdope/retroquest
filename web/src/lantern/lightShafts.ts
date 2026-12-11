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
const LIFT = 0.3
/** How much a colour's distance from grey is multiplied before it is lifted, so a muted pane still reads as colour. */
const SATURATION = 1.6

/** The breathing phase (radians) of the `slot`th beam on a picture: 0, half a turn, then the quarters, so the first two beams peak half a period apart and later ones are spread as wide as can be. */
export function beamPhase(slot: number): number {
  let fraction = 0
  let step = 0.5
  for (let n = slot; n > 0; n = Math.floor(n / 2)) {
    if (n % 2 === 1) fraction += step
    step /= 2
  }
  return fraction * 2 * Math.PI
}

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
  const sideOf = (at: number): number =>
    Math.min(1, Math.min(at, 1 - at) / SIDE_MARGIN)
  let best = 0
  for (const c of centres) {
    const near = Math.max(0, 1 - Math.abs(fraction - c) / STREAK_HALF_WIDTH)
    best = Math.max(best, near * Math.min(sideOf(fraction), sideOf(c)))
  }
  return best
}

/** `colour` made more vivid and then lifted towards white, so a pane reads as its colour and the beam brightens the picture instead of darkening it. */
export function liftTowardsLight(colour: Rgb): Rgb {
  const grey = 0.299 * colour[0] + 0.587 * colour[1] + 0.114 * colour[2]
  return colour.map((v) => {
    const vivid = Math.min(255, Math.max(0, grey + (v - grey) * SATURATION))
    return Math.round(vivid + (255 - vivid) * LIFT)
  }) as Rgb
}
