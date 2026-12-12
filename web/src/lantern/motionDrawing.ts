/**
 * What several kinds of movement need of the scene they play in: the area a
 * layer's specks are counted for, where a speck may be placed or stay, how
 * much of itself it shows near its shape's line, where a layer's light is,
 * and the painting redrawn (the flash and the heat haze). Each takes the
 * scene's `SceneEnv`; none knows of any one kind.
 */
import {
  pointPosition,
  distanceToLine,
  insideShape,
  polygonArea,
  rnd,
  spanAcross,
} from './motionGeometry'
import type {
  DrawingContext,
  Layer,
  PictureSource,
  Pt,
  Rect,
  SceneEnv,
} from './motionKind'

/** The size of the small copy of the picture a beam reads its colours from. */
export const SAMPLE_WIDTH = 192
export const SAMPLE_HEIGHT = 108

/** The square pixels of canvas a layer's specks are counted for: the visible part of its shape, else its rectangle. */
export function areaOf(layer: Layer): number {
  const rect = layer.rect
  if (!rect) return 0
  const points = layer.points
  if (!points) return rect.w * rect.h
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const boxArea =
    (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
  return boxArea > 0 ? (polygonArea(points) * rect.w * rect.h) / boxArea : 0
}

/** A place for a new speck: random inside the layer's shape and in view; failing that the first place of a grid over the rectangle that is, and null when the shape has none in view. */
export function placeIn(layer: Layer, rect: Rect): Pt | null {
  const points = layer.points
  for (let i = 0; i < 40; i++) {
    const x = rect.x + rnd() * rect.w
    const y = rect.y + rnd() * rect.h
    if (!points || insideShape(points, x, y)) return { x, y }
  }
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 20; j++) {
      const x = rect.x + ((i + 0.5) / 20) * rect.w
      const y = rect.y + ((j + 0.5) / 20) * rect.h
      if (points && insideShape(points, x, y)) return { x, y }
    }
  return null
}

/** Whether (`x`, `y`) is a place the layer's specks may be: anywhere for a layer with no shape. */
export function allowed(layer: Layer, x: number, y: number): boolean {
  return !layer.points || insideShape(layer.points, x, y)
}

/** How much of itself a speck at (`x`, `y`) shows: it fades out over a margin as it nears the line of the layer's shape. */
export function fadeAt(
  layer: Layer,
  env: SceneEnv,
  x: number,
  y: number,
): number {
  const points = layer.points
  const rect = layer.rect
  if (!points || !rect) return 1
  if (!insideShape(points, x, y)) return 0
  const margin = Math.min(60 * env.unit(), 0.25 * Math.min(rect.w, rect.h))
  return margin > 0 ? Math.min(1, distanceToLine(points, x, y) / margin) : 1
}

/** Set the alpha a speck at (`x`, `y`) is drawn with: the layer's, and for a drawn shape fading out towards its line. */
export function fade(
  c: CanvasRenderingContext2D,
  layer: Layer,
  env: SceneEnv,
  x: number,
  y: number,
): void {
  if (layer.points) c.globalAlpha = layer.alpha * fadeAt(layer, env, x, y)
}

/** The light the layer's spot is lit from: its mark on the picture, else the middle of its rectangle. */
export function lightOf(layer: Layer, env: SceneEnv): { x: number; y: number } {
  const mark = layer.spec.box?.mark
  if (mark)
    return pointPosition(
      mark,
      { width: env.width, height: env.height },
      env.picture,
    )
  const rect = layer.rect
  return rect
    ? { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }
    : { x: 0, y: 0 }
}

/**
 * How far from the light the layer's drawn shape (its polygon, else its rectangle) ends, nearest
 * side; unbounded when the layer has no shape, and nothing when the light lies outside it.
 */
export function edgeDistance(
  light: { x: number; y: number },
  layer: Layer,
  env: SceneEnv,
): number {
  const polygon = layer.spec.polygon
  if (!polygon) {
    const r = layer.rect
    if (!r) return Infinity
    const inside = Math.min(
      light.x - r.x,
      r.x + r.w - light.x,
      light.y - r.y,
      r.y + r.h - light.y,
    )
    return Math.max(0, inside)
  }
  const points = polygon.map((p) =>
    pointPosition(p, { width: env.width, height: env.height }, env.picture),
  )
  let best = Infinity
  let inside = false
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    if (
      a.y > light.y !== b.y > light.y &&
      light.x < a.x + ((light.y - a.y) / (b.y - a.y)) * (b.x - a.x)
    )
      inside = !inside
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = dx * dx + dy * dy
    const u = len
      ? Math.max(
          0,
          Math.min(1, ((light.x - a.x) * dx + (light.y - a.y) * dy) / len),
        )
      : 0
    best = Math.min(
      best,
      Math.hypot(light.x - a.x - u * dx, light.y - a.y - u * dy),
    )
  })
  return inside ? best : 0
}

/** The share of the distance to the shape's edge the moon's and lamp's glow reaches at most, so it fades out inside the shape. */
export const GLOW_REACH = 0.9

/** Where a moon's or lamp's glow shines from: the layer's light, or the middle of its rectangle when the light lies outside the shape (and no glow is drawn when that lies outside too). */
export function glowLight(
  layer: Layer,
  rect: Rect,
  env: SceneEnv,
): { x: number; y: number } {
  const mark = lightOf(layer, env)
  return edgeDistance(mark, layer, env) > 0
    ? mark
    : { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }
}

/** The path of the layer's drawn shape on `c`: its polygon, else its rectangle. */
export function shapePath(
  c: DrawingContext,
  layer: Layer,
  rect: Rect,
  env: SceneEnv,
): void {
  c.beginPath()
  if (layer.spec.polygon) {
    layer.spec.polygon.forEach((point, i) => {
      const at = pointPosition(
        point,
        { width: env.width, height: env.height },
        env.picture,
      )
      if (i === 0) c.moveTo(at.x, at.y)
      else c.lineTo(at.x, at.y)
    })
    c.closePath()
  } else c.rect(rect.x, rect.y, rect.w, rect.h)
}

/** The painting as it is shown, patches included, drawn onto `c` as it lies on the canvas. */
export function paintPicture(
  c: DrawingContext,
  from: PictureSource,
  env: SceneEnv,
): void {
  const drawnW = env.picture.width * env.cover()
  const drawnH = env.picture.height * env.cover()
  const left = (env.width - drawnW) / 2
  const top = (env.height - drawnH) / 2
  c.drawImage(from.image, left, top, drawnW, drawnH)
  for (const patch of from.patches?.() ?? [])
    c.drawImage(patch, left, top, drawnW, drawnH)
}

/** The painting added to itself `passes` times at `alpha` over what `c` holds, so bright paint flares towards white and dark paint stays deep. */
export function addPicture(
  c: DrawingContext,
  from: PictureSource,
  env: SceneEnv,
  alpha: number,
  passes: number,
): void {
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = alpha
  for (let i = 0; i < passes; i++) paintPicture(c, from, env)
  c.globalCompositeOperation = 'source-over'
}

/**
 * The flared painting laid over the layer's shape on `c`, with a soft edge
 * where the browser can make one (an offscreen canvas, at the canvas's own
 * resolution, masked by the blurred shape), else with the shape's hard line.
 */
export function flareInside(
  c: CanvasRenderingContext2D,
  layer: Layer,
  rect: Rect,
  env: SceneEnv,
  from: PictureSource,
  alpha: number,
): void {
  const { width, height } = env
  const pixels = c.canvas ? c.canvas.width / width : 1
  const o = env.scratchContext(
    Math.max(1, Math.round(width * pixels)),
    Math.max(1, Math.round(height * pixels)),
  )
  if (!o) {
    c.save()
    shapePath(c, layer, rect, env)
    c.clip()
    paintPicture(c, from, env)
    addPicture(c, from, env, alpha, 2)
    c.restore()
    return
  }
  o.setTransform(pixels, 0, 0, pixels, 0, 0)
  o.clearRect(0, 0, width, height)
  paintPicture(o, from, env)
  addPicture(o, from, env, alpha, 2)
  keepSoftlyInside(o, layer, rect, env, pixels, 24 * env.unit())
  c.drawImage(o.canvas, 0, 0, width, height)
}

/**
 * Keep of the scratch drawing `o` (whole-canvas, `pixels` canvas pixels a
 * scene pixel) only what lies inside the layer's shape, its edge softened by
 * `blur` scene pixels. The soft shape is drawn on a canvas of its own, as the
 * blurred shadow of the shape thrown from far off it, and laid into `o` with
 * `destination-in`: drawing the shadow under `destination-in` straight onto `o`
 * wipes the whole of `o` in Chromium. Where there is no second canvas the
 * edge is hard.
 */
export function keepSoftlyInside(
  o: OffscreenCanvasRenderingContext2D,
  layer: Layer,
  rect: Rect,
  env: SceneEnv,
  pixels: number,
  blur: number,
): void {
  const mask = env.maskContext(o.canvas.width, o.canvas.height)
  o.globalAlpha = 1
  o.globalCompositeOperation = 'destination-in'
  if (!mask) {
    o.setTransform(pixels, 0, 0, pixels, 0, 0)
    shapePath(o, layer, rect, env)
    o.fillStyle = '#000'
    o.fill()
    o.globalCompositeOperation = 'source-over'
    return
  }
  const far = 4 * Math.max(env.width, env.height)
  mask.setTransform(1, 0, 0, 1, 0, 0)
  mask.clearRect(0, 0, mask.canvas.width, mask.canvas.height)
  mask.setTransform(pixels, 0, 0, pixels, -far * pixels, 0)
  mask.shadowColor = '#000'
  mask.shadowBlur = blur * pixels
  mask.shadowOffsetX = far * pixels
  shapePath(mask, layer, rect, env)
  mask.fillStyle = '#000'
  mask.fill()
  mask.shadowColor = 'transparent'
  o.setTransform(1, 0, 0, 1, 0, 0)
  o.drawImage(mask.canvas, 0, 0)
  o.globalCompositeOperation = 'source-over'
  o.setTransform(pixels, 0, 0, pixels, 0, 0)
}

/** A dust speck or mist puff that has left the shape's line comes back in on its far side: across the row, or from the bottom of the column. */
export function comeBackIn(
  layer: Layer,
  rect: Rect,
  p: { x: number; y: number },
): void {
  const points = layer.points
  if (!points || insideShape(points, p.x, p.y)) return
  const row = spanAcross(points, 'row', p.y)
  if (row && p.x > row.max) p.x = row.min + 1
  else if (row && p.x < row.min) p.x = row.max - 1
  else {
    const column = spanAcross(points, 'column', p.x)
    if (column && p.y < column.min) p.y = column.max - 1
    else if (column && p.y > column.max) p.y = column.min + 1
  }
  if (!insideShape(points, p.x, p.y)) {
    const at = placeIn(layer, rect)
    if (at) {
      p.x = at.x
      p.y = at.y
    }
  }
}
