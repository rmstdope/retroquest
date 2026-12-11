/**
 * The timing and colour of Lamp glow: how brightly a lamp's pool of light
 * burns at a given moment. Pure, so the scene only has to ask.
 */

/** How far the brightness wavers either way, as a share of full brightness. */
export const LAMP_FLICKER = 0.12
/** How long one dip lasts, in milliseconds: about a third of a second. */
export const LAMP_DIP_MS = 330
/** How bright the light is at the bottom of a dip, as a share of full brightness. */
export const LAMP_DIP_DEPTH = 2 / 3
/** The room each dip has in its slot, in milliseconds, so the gaps run from five to six seconds. */
const DIP_SLOT_MS = 5500
const DIP_JITTER_MS = 500

/** How far the pool reaches at amount 1, in pixels of a 1920 pixel wide picture: 80 pixels on a 960 pixel one. */
export const LAMP_REACH_PX = 160
/** The pale, yellow gold of an oil lamp's light. */
const LAMP_RGB = '255,214,140'

/** The flicker's three wavers: their share of it and their length in milliseconds per radian, none a multiple of another. */
const WAVERS: readonly (readonly [number, number, number])[] = [
  [0.5, 137, 1.3],
  [0.3, 89, 0.4],
  [0.2, 211, 2.1],
]

/** A steady number from 0 to 1 for the whole number `n`. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** Where the dip of slot `n` starts, in milliseconds. */
function dipStart(n: number): number {
  return n * DIP_SLOT_MS + hash(n) * DIP_JITTER_MS * 2
}

/**
 * How bright the lamp burns `ms` milliseconds in, as a share of its full
 * brightness: about 12 percent either way, never in a rhythm, and now and
 * then a short dip to two thirds.
 */
export function lampFlicker(ms: number): number {
  let wave = 0
  for (const [share, period, phase] of WAVERS)
    wave += share * Math.sin(ms / period + phase)
  let level = 1 + LAMP_FLICKER * wave
  const slot = Math.floor(ms / DIP_SLOT_MS)
  for (const n of [slot - 1, slot]) {
    const into = ms - dipStart(n)
    if (into > 0 && into < LAMP_DIP_MS) {
      const dip = Math.sin((Math.PI * into) / LAMP_DIP_MS)
      level *= 1 - (1 - LAMP_DIP_DEPTH) * dip
    }
  }
  return level
}

/** The colour of the light at `alpha` opacity. */
export function lampGlowColour(alpha: number): string {
  return `rgba(${LAMP_RGB},${alpha})`
}
