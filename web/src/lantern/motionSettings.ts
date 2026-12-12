/**
 * The settings and default placements the kinds of movement share: the
 * sliders the studio shows for them, and the shapes a floating kind plays in
 * when none is drawn for it.
 */
import type { EffectSetting } from './motionKind'

/** The whole picture, as a shape. */
export const WHOLE_PICTURE: [number, number][][] = [
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
]

/** A band across the picture, as a shape: from `x0` to `x1` and from `y0` to `y1`, in picture fractions. */
export function band(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): [number, number][][] {
  return [
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
  ]
}

/** The amount of an effect: 1 is the density the game always had. For fire, the moon's glow and a lamp's glow it widens the glow's reach (inside the spot); for pond ripples it is how closely the waves are spaced, and 0 stills them. */
export const AMOUNT: EffectSetting = {
  id: 'amount',
  title: 'Amount',
  min: 0,
  max: 5,
  step: 0.05,
  default: 1,
}
/** The speed of an effect: 1 is the pace the game always had. */
export const SPEED: EffectSetting = {
  id: 'speed',
  title: 'Speed',
  min: 0,
  max: 5,
  step: 0.05,
  default: 1,
}
/** How strongly a fire glows. */
export const GLOW: EffectSetting = {
  id: 'glow',
  title: 'Glow',
  min: 0,
  max: 4,
  step: 0.05,
  default: 1,
}
/** How strongly the reflection of a pond wavers, or how solid drifting clouds are. */
export const STRENGTH: EffectSetting = {
  id: 'strength',
  title: 'Strength',
  min: 0,
  max: 4,
  step: 0.05,
  default: 1,
}
/** How many ripples run along what sways: about 1.5 for a flag, 0.5 for grass or a tree. */
export const WAVES: EffectSetting = {
  id: 'waves',
  title: 'Waves',
  min: 0.1,
  max: 4,
  step: 0.05,
  default: 1,
}
/** How much a glow travels in bands along its shape rather than breathing as one: 0 breathes, 1 or more flows (lava, runes). */
export const FLOW: EffectSetting = {
  id: 'flow',
  title: 'Flow',
  min: 0,
  max: 2,
  step: 0.05,
  default: 0,
}
