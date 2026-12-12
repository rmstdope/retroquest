/**
 * What the kinds that follow a drawn shape share: the shape's corners on the
 * canvas, the frame its first side gives (the side that holds still for sway,
 * the upstream side for flowing water), how much a speck shows near its
 * line, the picture's colour under a point, and the copies of the painting
 * they redraw from (as shown, and turned into a shape's frame), each made once
 * for a picture and the patches over it, and never before the picture has
 * decoded.
 */
import { distanceToLine, insideShape, pointPosition } from './motionGeometry'
import { SAMPLE_HEIGHT, SAMPLE_WIDTH, paintPicture } from './motionDrawing'
import type { Layer, PictureSource, Pt, SceneEnv } from './motionKind'

/** A colour as red, green and blue, 0 to 255. */
export type Rgb = [number, number, number]

/** The frame of a drawn shape, from its first side. */
export interface ShapeFrame {
  /** The first corner. */
  anchor: Pt
  /** The unit direction of the first side. */
  along: Pt
  /** The unit direction square to the first side, pointing into the shape. */
  into: Pt
  /** How far the shape reaches into itself from its first side. */
  depth: number
  /** How far the shape reaches back behind its first side (0 or less). */
  behind: number
  /** Where the shape begins and ends along its first side, measured from the anchor. */
  from: number
  to: number
}

/** The frame the first side of the shape `points` gives it. */
export function shapeFrame(points: readonly Pt[]): ShapeFrame {
  const anchor = points[0]
  const next = points[1] ?? anchor
  const length = Math.hypot(next.x - anchor.x, next.y - anchor.y) || 1
  const along = {
    x: (next.x - anchor.x) / length,
    y: (next.y - anchor.y) / length,
  }
  let into = { x: -along.y, y: along.x }
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length
  if ((cx - anchor.x) * into.x + (cy - anchor.y) * into.y < 0)
    into = { x: -into.x, y: -into.y }
  let from = Infinity
  let to = -Infinity
  let behind = 0
  let depth = 0
  for (const p of points) {
    const u = (p.x - anchor.x) * along.x + (p.y - anchor.y) * along.y
    const v = (p.x - anchor.x) * into.x + (p.y - anchor.y) * into.y
    from = Math.min(from, u)
    to = Math.max(to, u)
    behind = Math.min(behind, v)
    depth = Math.max(depth, v)
  }
  return { anchor, along, into, depth, behind, from, to }
}

/** The corners of the layer's drawn shape, in canvas pixels; empty when it has none. */
export function spotPoints(layer: Layer, env: SceneEnv): Pt[] {
  return (layer.spec.polygon ?? []).map((p) =>
    pointPosition(p, { width: env.width, height: env.height }, env.picture),
  )
}

/** How much a speck at (`x`, `y`) shows: nothing outside the shape `points`, fading in over `margin` from its line. */
export function insideFade(
  points: readonly Pt[],
  x: number,
  y: number,
  margin: number,
): number {
  if (!insideShape(points, x, y)) return 0
  return margin > 0 ? Math.min(1, distanceToLine(points, x, y) / margin) : 1
}

/** The colour of the picture shown at canvas point (`x`, `y`), or `fallback` where it cannot be read. */
export function pictureColour(
  env: SceneEnv,
  x: number,
  y: number,
  fallback: Rgb,
): Rgb {
  const data = env.pictureColours()
  if (!data) return fallback
  const drawnW = env.picture.width * env.cover()
  const drawnH = env.picture.height * env.cover()
  const fx = (x - (env.width - drawnW) / 2) / drawnW
  const fy = (y - (env.height - drawnH) / 2) / drawnH
  const sx = Math.min(
    SAMPLE_WIDTH - 1,
    Math.max(0, Math.floor(fx * SAMPLE_WIDTH)),
  )
  const sy = Math.min(
    SAMPLE_HEIGHT - 1,
    Math.max(0, Math.floor(fy * SAMPLE_HEIGHT)),
  )
  const at = (sy * SAMPLE_WIDTH + sx) * 4
  if (data[at + 3] === 0) return fallback
  return [data[at], data[at + 1], data[at + 2]]
}

/** The colour `rgb` lifted `share` of the way to white, as `r,g,b` for an `rgba()`. */
export function towardsWhite(rgb: Rgb, share: number): string {
  const lift = (v: number): number => Math.round(v + (255 - v) * share)
  return `${lift(rgb[0])},${lift(rgb[1])},${lift(rgb[2])}`
}

const imageIds = new WeakMap<object, number>()
let nextImageId = 1

/** A number for the image `image`, the same each time it is asked for. */
function imageId(image: CanvasImageSource): number {
  let id = imageIds.get(image)
  if (id === undefined) {
    id = nextImageId++
    imageIds.set(image, id)
  }
  return id
}

/** What the picture as shown is: its image and the patches over it now, so a copy of it is made again when either changes. */
export function pictureKey(source: PictureSource): string {
  const patches = source.patches?.() ?? []
  return [source.image, ...patches].map(imageId).join('+')
}

/** Whether the picture can be copied: not while an image of it (or a patch over it) has not decoded. */
export function pictureReady(source: PictureSource): boolean {
  return [source.image, ...(source.patches?.() ?? [])].every(
    (image) => !('naturalWidth' in image) || image.naturalWidth > 0,
  )
}

const shownCopies = new WeakMap<
  PictureSource,
  { key: string; canvas: OffscreenCanvas }
>()

/**
 * The painting as shown (patches laid) on a canvas the scene's size, at
 * `pixels` canvas pixels a scene pixel; made once a picture, its patches and
 * size. Null where the browser has no offscreen canvas or the picture is not
 * there or not decoded yet.
 */
export function shownPicture(
  env: SceneEnv,
  pixels: number,
): OffscreenCanvas | null {
  const source = env.source
  if (
    !source ||
    typeof OffscreenCanvas === 'undefined' ||
    !pictureReady(source)
  )
    return null
  const key = `${pictureKey(source)}@${env.width}x${env.height}x${pixels}`
  const kept = shownCopies.get(source)
  if (kept && kept.key === key) return kept.canvas
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(env.width * pixels)),
    Math.max(1, Math.round(env.height * pixels)),
  )
  const o = canvas.getContext('2d')
  if (!o) return null
  o.setTransform(pixels, 0, 0, pixels, 0, 0)
  paintPicture(o, source, env)
  shownCopies.set(source, { key, canvas })
  return canvas
}

/** Where a framed copy of the painting starts and how big it is, in the frame (x into the shape, y along its first side). */
export interface FramedBox {
  x: number
  y: number
  w: number
  h: number
}

/** The box of the frame a shape's strips are cut from: its whole depth, and `reach` beyond each end of its first side. */
export function framedBox(f: ShapeFrame, reach: number): FramedBox {
  const x = f.behind - 2
  const y = f.from - reach - 2
  return { x, y, w: f.depth - x + 2, h: f.to - f.from + 2 * reach + 4 }
}

const framedCopies = new WeakMap<
  Layer,
  { key: string; canvas: OffscreenCanvas }
>()

/**
 * The painting as shown, turned into the frame of the layer's shape and cut to
 * `box`, at `pixels` canvas pixels a scene pixel; made once a layer, picture,
 * patches and size. Null where the browser has no offscreen canvas or the
 * picture is not there or not decoded yet.
 */
export function framedPicture(
  layer: Layer,
  env: SceneEnv,
  f: ShapeFrame,
  box: FramedBox,
  pixels: number,
): OffscreenCanvas | null {
  const source = env.source
  if (
    !source ||
    typeof OffscreenCanvas === 'undefined' ||
    !pictureReady(source)
  )
    return null
  const key = `${pictureKey(source)}@${env.width}x${env.height}x${pixels}x${box.w}x${box.h}`
  const kept = framedCopies.get(layer)
  if (kept && kept.key === key) return kept.canvas
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.ceil(box.w * pixels)),
    Math.max(1, Math.ceil(box.h * pixels)),
  )
  const o = canvas.getContext('2d')
  if (!o) return null
  const { anchor: a, along: t, into: n } = f
  // A scene point p lands at ((p − a)·n − box.x, (p − a)·t − box.y).
  o.setTransform(
    pixels * n.x,
    pixels * t.x,
    pixels * n.y,
    pixels * t.y,
    pixels * (-(n.x * a.x + n.y * a.y) - box.x),
    pixels * (-(t.x * a.x + t.y * a.y) - box.y),
  )
  paintPicture(o, source, env)
  framedCopies.set(layer, { key, canvas })
  return canvas
}
