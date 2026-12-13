/**
 * How a movement meets the line of the shape drawn for it. `showsAt` is the one
 * answer to how much of a movement shows at a point of its shape: a kind says
 * in its table entry (`edge`) how it meets the line, and everything that fades
 * towards it asks here, whether speck by speck (`layerEdge(…).shows`) or with
 * a mask of the whole shape (`layerEdge(…).mask`). None of it knows of any one
 * kind.
 */
import {
  distanceToLine,
  distanceToSegment,
  insideShape,
  pointPosition,
} from './motionGeometry'
import type {
  FadedEdge,
  Layer,
  LayerEdge,
  MotionKindDef,
  Pt,
  Rect,
  SceneEnv,
  ShapeMask,
} from './motionKind'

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

/** The width of picture a mask is made for at most. */
const MASK_PICTURE_WIDTH = 960
/** The same for a soft edge that spreads past the line, which is blurred enough to need no finer one. */
const SOFT_MASK_PICTURE_WIDTH = 480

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
  sides?: readonly Side[],
): number {
  let near = Infinity
  if (!sides) near = distanceToLine(points, x, y)
  else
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

/** A fade over `px` scene pixels (times the scene's unit) inside the line, narrower in a small shape: never more than `share` of its rectangle's smaller side. */
export function fadeOver(px: number, share: number): FadedEdge {
  return {
    fade: (_points, rect, env) => ({
      to: Math.min(px * env.unit(), share * Math.min(rect.w, rect.h)),
    }),
  }
}

/** How the specks that float over the picture (dust, leaves, rain and the like) fade in a drawn shape. */
export const SPECK_EDGE = fadeOver(60, 0.25)

/** The corners of the layer's drawn shape in canvas pixels; empty when none is drawn. */
function drawnShape(layer: Layer, env: SceneEnv): Pt[] {
  const canvas = { width: env.width, height: env.height }
  return (layer.spec.polygon ?? []).map((p) =>
    pointPosition(p, canvas, env.picture),
  )
}

/** The corners of the layer's drawn shape in canvas pixels, else of its rectangle `rect`. */
export function outlineOf(layer: Layer, rect: Rect, env: SceneEnv): Pt[] {
  if (layer.spec.polygon) return drawnShape(layer, env)
  return [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h },
  ]
}

/** What `fade` shows of the shape `points`, sampled into a canvas over `rect` and as far past it as the fade reaches; null where there is no offscreen canvas. */
export function edgeMask(
  points: readonly Pt[],
  rect: Rect,
  env: SceneEnv,
  fade: EdgeFade,
): ShapeMask | null {
  if (typeof OffscreenCanvas === 'undefined') return null
  const past = Math.max(0, -(fade.from ?? 0))
  const x = Math.max(0, rect.x - past)
  const y = Math.max(0, rect.y - past)
  const w = Math.min(env.width, rect.x + rect.w + past) - x
  const h = Math.min(env.height, rect.y + rect.h + past) - y
  const widest = past > 0 ? SOFT_MASK_PICTURE_WIDTH : MASK_PICTURE_WIDTH
  const scale = Math.min(1, widest / (env.cover() * env.picture.width))
  const width = Math.max(1, Math.ceil(w * scale))
  const height = Math.max(1, Math.ceil(h * scale))
  const canvas = new OffscreenCanvas(width, height)
  const c = canvas.getContext('2d')
  if (!c) return null
  const image = c.createImageData(width, height)
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++)
      image.data[(row * width + column) * 4 + 3] = Math.round(
        255 *
          showsAt(
            points,
            fade,
            x + (column + 0.5) / scale,
            y + (row + 0.5) / scale,
          ),
      )
  c.putImageData(image, 0, 0)
  return { canvas, x, y, w: width / scale, h: height / scale, scale }
}

/** Each layer's mask, kept while the sizes and the fade's reach stay; a shape that changes is a new layer. */
const masks = new WeakMap<Layer, { key: string; mask: ShapeMask | null }>()

/**
 * The edge of `layer`, a layer of the kind `def`, over `rect`: how much of it
 * shows at a point and over its whole shape. With no shape drawn, a floating
 * kind shows whole everywhere and a kind that lives on a spot shows nothing
 * speck by speck.
 */
export function layerEdge(
  def: MotionKindDef,
  layer: Layer,
  rect: Rect,
  env: SceneEnv,
): LayerEdge {
  const drawn = drawnShape(layer, env)
  const outline = drawn.length ? drawn : outlineOf(layer, rect, env)
  const faded = typeof def.edge === 'object' ? def.edge : null
  let fade: EdgeFade | null = null
  const fadeNow = (by: FadedEdge): EdgeFade =>
    (fade ??= by.fade(outline, rect, env))
  return {
    outline,
    shows(x: number, y: number): number {
      if (!drawn.length) return def.spot ? 0 : 1
      return faded ? showsAt(drawn, fadeNow(faded), x, y) : 1
    },
    mask(): ShapeMask | null {
      if (!faded) return null
      const { from, to } = fadeNow(faded)
      const key = `${env.width}x${env.height}x${env.picture.width}x${env.picture.height}:${from}:${to}`
      const kept = masks.get(layer)
      if (kept && kept.key === key) return kept.mask
      const mask = edgeMask(outline, rect, env, fadeNow(faded))
      masks.set(layer, { key, mask })
      return mask
    },
  }
}
