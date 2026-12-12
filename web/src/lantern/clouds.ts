/**
 * The arithmetic of the drifting clouds: how many there are, the puffs one is
 * made of, the colours it takes from the painted sky, and how it thins away
 * towards the edge of the shape drawn for it. The drawing is in
 * `kinds/clouds.ts`.
 */
import { SAMPLE_HEIGHT, SAMPLE_WIDTH } from './motionDrawing'
import { insideShape, rnd } from './motionGeometry'
import type { Rgb } from './lightShafts'
import type { Pt } from './motionKind'

/** The width of the picture the cloud sizes, spacing and fade band are given for. */
export const CLOUD_PICTURE_WIDTH = 960

/** The width of shape that holds one cloud at Amount 1. */
const CLOUD_SPACING = 190
/** How many puffs a cloud is made of. */
const PUFFS = 14
/** The widest the fade band is. */
const BAND_MAX = 70
/** The share of the shape's smaller side the fade band takes. */
const BAND_SHARE = 0.35
/** How near a picture's border, in picture fractions, both ends of a side lie for it to run along it. */
const BORDER = 0.002

/** One puff of a cloud: where it lies from the cloud's centre, and its radius. */
export interface Puff {
  dx: number
  dy: number
  r: number
}

/** The colours of a cloud: its lit top and its shaded underside. */
export interface CloudTint {
  light: Rgb
  shade: Rgb
}

/** One side of a shape. */
export type Edge = readonly [Pt, Pt]

/** The tint where the painting cannot be read. */
const PLAIN_TINT: CloudTint = {
  light: [255, 252, 246],
  shade: [125, 135, 155],
}

/** `from` moved the share `t` of the way to `to`. */
export function mixRgb(from: Rgb, to: Rgb, t: number): Rgb {
  const at = (i: 0 | 1 | 2): number =>
    Math.round(from[i] + (to[i] - from[i]) * t)
  return [at(0), at(1), at(2)]
}

/** How many clouds a shape `width` pixels wide (of a 960 wide picture) holds at `amount`. */
export function cloudCount(width: number, amount: number): number {
  if (amount <= 0) return 0
  return Math.max(1, Math.round(Math.max(1, width / CLOUD_SPACING) * amount))
}

/** The puffs of a cloud `width` wide and `height` high: a row of them, humped in the middle. */
export function makePuffs(width: number, height: number): Puff[] {
  return Array.from({ length: PUFFS }, (_, i) => {
    const u = i / (PUFFS - 1)
    const hump = Math.sin(u * Math.PI)
    return {
      dx: (u - 0.5) * width * 0.9 + (rnd() - 0.5) * width * 0.12,
      dy: -hump * height * 0.3 + (rnd() - 0.35) * height * 0.3,
      r: height * (0.3 + rnd() * 0.18) * (0.7 + hump * 0.6),
    }
  })
}

/**
 * The tint of the clouds in `polygon` (picture fractions), from the colour
 * sample `data` of the painting: the average of the sky inside the shape,
 * paled for the lit tops and darkened for the undersides.
 */
export function skyTint(
  data: Uint8ClampedArray | null,
  polygon: readonly Pt[],
): CloudTint {
  if (!data) return PLAIN_TINT
  const sum = [0, 0, 0]
  let n = 0
  for (let y = 0; y < SAMPLE_HEIGHT; y++)
    for (let x = 0; x < SAMPLE_WIDTH; x++) {
      const at = (y * SAMPLE_WIDTH + x) * 4
      if (
        data[at + 3] === 0 ||
        !insideShape(
          polygon,
          (x + 0.5) / SAMPLE_WIDTH,
          (y + 0.5) / SAMPLE_HEIGHT,
        )
      )
        continue
      for (let c = 0; c < 3; c++) sum[c] += data[at + c]
      n++
    }
  if (n === 0) return PLAIN_TINT
  const sky: Rgb = [sum[0] / n, sum[1] / n, sum[2] / n]
  return {
    light: mixRgb(sky, [255, 255, 255], 0.62),
    shade: mixRgb(sky, [40, 40, 60], 0.25),
  }
}

/** The sides of the shape `points` that lie inside the picture: every side but those along its border, told by the same corners in picture `fractions`. */
export function innerEdges(
  points: readonly Pt[],
  fractions: readonly Pt[],
): Edge[] {
  const alongBorder = (a: Pt, b: Pt): boolean =>
    (['x', 'y'] as const).some(
      (axis) =>
        (a[axis] <= BORDER && b[axis] <= BORDER) ||
        (a[axis] >= 1 - BORDER && b[axis] >= 1 - BORDER),
    )
  return points.flatMap((a, i): Edge[] => {
    const j = (i + 1) % points.length
    return alongBorder(fractions[i], fractions[j]) ? [] : [[a, points[j]]]
  })
}

/** How wide the fade band of a shape `width` × `height` is, on a picture drawn `pictureWidth` wide. */
export function fadeBand(
  width: number,
  height: number,
  pictureWidth: number,
): number {
  return Math.min(
    (BAND_MAX * pictureWidth) / CLOUD_PICTURE_WIDTH,
    BAND_SHARE * Math.min(width, height),
  )
}

/** How much of a cloud shows at (`x`, `y`): none outside the shape or on an inner edge, all of it `band` or more inside. */
export function fadeAlpha(
  points: readonly Pt[],
  edges: readonly Edge[],
  band: number,
  x: number,
  y: number,
): number {
  if (!insideShape(points, x, y)) return 0
  let near = Infinity
  for (const [a, b] of edges) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = dx * dx + dy * dy
    const t = len
      ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len))
      : 0
    near = Math.min(near, Math.hypot(x - a.x - t * dx, y - a.y - t * dy))
  }
  if (near >= band) return 1
  const s = near / band
  return s * s * (3 - 2 * s)
}
