/**
 * How a movement meets the line of the shape drawn for it. `showsAt` is the one
 * answer to how much of a movement shows at a point of its shape: a kind says
 * in its table entry (`edge`) how it meets the line, and everything that fades
 * towards it asks here, whether speck by speck (`layerEdge(…).shows`) or with
 * a mask of the whole shape (`layerEdge(…).mask`). None of it knows of any one
 * kind.
 */
import { distanceToSegment, insideShape, pointPosition } from './motionGeometry'
import type { Pt, SceneEnv } from './motionKind'

/** One side of a shape. */
export type Side = readonly [Pt, Pt]

/** How a movement fades at the line of its shape, in scene pixels. */
export interface EdgeFade {
  /** How far inside the line the movement has faded to nothing; negative is outside it, for a soft edge that spreads past the line. Default 0. */
  from?: number
  /** How far inside the line the movement shows whole. */
  to: number
  /** Whether it eases in and out rather than rising evenly. */
  eased?: boolean
  /** The sides it fades at; default every side of the shape. */
  sides?: readonly Side[]
}

/** How near a picture's border, in picture fractions, both ends of a side lie for it to run along it. */
const BORDER = 0.002

/** The share of the way from its light to the shape's line that a moon's or lamp's glow reaches at most. */
export const GLOW_REACH = 0.9

/** The sides of the shape `points`, each from a corner to the next. */
function sidesOf(points: readonly Pt[]): Side[] {
  return points.map((a, i): Side => [a, points[(i + 1) % points.length]])
}

/** How far (`x`, `y`) lies inside the shape `points` from the nearest of `sides` (default all of them); negative outside it. */
function depthAt(
  points: readonly Pt[],
  x: number,
  y: number,
  sides: readonly Side[] = sidesOf(points),
): number {
  let near = Infinity
  for (const [a, b] of sides)
    near = Math.min(near, distanceToSegment(a, b, x, y))
  return insideShape(points, x, y) ? near : -near
}

/** How much of a movement shows at (`x`, `y`) of the shape `points`, from 0 to 1, as `fade` has it. */
export function showsAt(
  points: readonly Pt[],
  fade: EdgeFade,
  x: number,
  y: number,
): number {
  const from = fade.from ?? 0
  // Most points outside are settled without measuring a side.
  if (from >= 0 && !insideShape(points, x, y)) return 0
  const depth = depthAt(points, x, y, fade.sides)
  if (depth >= fade.to && points.length > 0) return 1
  if (depth <= from) return 0
  const share = (depth - from) / (fade.to - from)
  return fade.eased ? share * share * (3 - 2 * share) : share
}

/** The fade that stands for a line blurred by `blur` scene pixels: half on the line, gone `blur` outside it and whole `blur` inside. */
export function softLine(blur: number): EdgeFade {
  return { from: -blur, to: blur, eased: true }
}

/** The sides of the shape `points` (canvas pixels) that lie inside the picture: every side but those along its border. */
export function sidesInPicture(points: readonly Pt[], env: SceneEnv): Side[] {
  const canvas = { width: env.width, height: env.height }
  const origin = pointPosition({ x: 0, y: 0 }, canvas, env.picture)
  const end = pointPosition({ x: 1, y: 1 }, canvas, env.picture)
  const fraction = (p: Pt): Pt => ({
    x: (p.x - origin.x) / (end.x - origin.x),
    y: (p.y - origin.y) / (end.y - origin.y),
  })
  return sidesOf(points).filter(([p, q]) => {
    const a = fraction(p)
    const b = fraction(q)
    return !(['x', 'y'] as const).some(
      (axis) =>
        (a[axis] <= BORDER && b[axis] <= BORDER) ||
        (a[axis] >= 1 - BORDER && b[axis] >= 1 - BORDER),
    )
  })
}

/** How far a glow shining from `light` may reach in the shape `points`: short of its nearest side, and nowhere when the light lies outside it. */
export function glowRadius(light: Pt, points: readonly Pt[]): number {
  return GLOW_REACH * Math.max(0, depthAt(points, light.x, light.y))
}
