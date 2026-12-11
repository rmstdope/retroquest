/**
 * The movement of Heat haze: the sideways push the picture gets inside its
 * shape, as waves that climb through it, and how that push dies away towards
 * the top of the shape. Pure, so the scene only has to ask. Sizes are for a
 * 1920 pixel wide picture; the caller scales them to the canvas.
 */

/** The greatest sideways push at amount 1, in pixels of a 1920 pixel wide picture. */
export const HAZE_PUSH = 6
/** The distance between two waves, in pixels of a 1920 pixel wide picture. */
export const HAZE_WAVELENGTH = 44
/** How fast the waves climb at speed 1, in pixels a second of a 1920 pixel wide picture. */
export const HAZE_CLIMB = 68
/** The finer, crossing wave's wavelength, as a fraction of the main one's. */
const FINE_RATIO = 0.45
/** How much of the push the finer wave carries. */
const FINE_WEIGHT = 0.3
/** How far across a row the finer wave's phase turns once, as a multiple of the wavelength. */
const FINE_TILT = 3

/** The haze's side fade takes this fraction of the shape's width at each side. */
export const HAZE_SIDE_FADE = 0.18

/** Smooth 0 to 1 rise of `v` between `from` and `to`. */
function smooth(from: number, to: number, v: number): number {
  const d = Math.min(1, Math.max(0, (v - from) / (to - from)))
  return d * d * (3 - 2 * d)
}

/**
 * How strong the haze is `depth` of the way down its shape (0 at the top, 1
 * at the bottom), 0 to 1: gone at the top, strongest low, and eased out again
 * in the last few percent so the shape's lower edge cannot be seen, unless
 * `fadeBottom` is false (the shape runs to the picture's lower edge).
 */
export function hazeEnvelope(depth: number, fadeBottom = true): number {
  const rise = smooth(0, 0.8, depth)
  return fadeBottom ? rise * (1 - smooth(0.93, 1, depth)) : rise
}

/** How much of the haze is left `across` of the way across its shape from a side (0 at the side itself, 1 and beyond inside): eased in over the first 18%. */
export function hazeSide(across: number): number {
  return smooth(0, HAZE_SIDE_FADE, across)
}

/**
 * The sideways push in canvas pixels of the picture row `y` (measured from the
 * top of the shape, canvas pixels) at column `x`, `ms` milliseconds into the
 * show: a main wave climbing upward and a finer one crossing it. `k` is the
 * canvas size of a 1920-wide-picture pixel; 0 at amount 0. Without the
 * envelope: that is the caller's.
 */
export function hazePush(
  y: number,
  x: number,
  ms: number,
  amount: number,
  k = 1,
  speed = 1,
): number {
  if (amount <= 0) return 0
  const lift = (HAZE_CLIMB * speed * ms) / 1000
  const wave = Math.sin((2 * Math.PI * (y / k + lift)) / HAZE_WAVELENGTH)
  const fine = Math.sin(
    (2 * Math.PI * (y / k + lift * 0.7)) / (HAZE_WAVELENGTH * FINE_RATIO) +
      (2 * Math.PI * (x / k)) / (HAZE_WAVELENGTH * FINE_TILT),
  )
  return (
    HAZE_PUSH * amount * k * ((1 - FINE_WEIGHT) * wave + FINE_WEIGHT * fine)
  )
}
