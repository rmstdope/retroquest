/**
 * What several kinds of movement need of the scene they play in: the area a
 * layer's specks are counted for, where a speck may be placed or stay, where a
 * layer's light is, and the painting redrawn (the flash, the heat haze and the ripples). Each takes the
 * scene's `SceneEnv`; none knows of any one kind.
 */
import {
  pointPosition,
  insideShape,
  polygonArea,
  rnd,
  spanAcross,
} from './motionGeometry'
import { glowRadius, outlineOf } from './shapeEdge'
import type {
  DrawingContext,
  Layer,
  LayerEdge,
  PictureSource,
  Pt,
  Rect,
  SceneEnv,
  ShapeMask,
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

/** Set the alpha a speck at (`x`, `y`) is drawn with: the layer's, and for a drawn shape as much of it as `edge` shows there. */
export function fade(
  c: CanvasRenderingContext2D,
  layer: Layer,
  edge: LayerEdge,
  x: number,
  y: number,
): void {
  if (layer.points) c.globalAlpha = layer.alpha * edge.shows(x, y)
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

/** Where a moon's or lamp's glow shines from: the layer's light, or the middle of its rectangle when the light lies outside the shape (and no glow is drawn when that lies outside too). */
export function glowLight(
  layer: Layer,
  rect: Rect,
  env: SceneEnv,
): { x: number; y: number } {
  const mark = lightOf(layer, env)
  return glowRadius(mark, outlineOf(layer, rect, env)) > 0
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

/** A patch's own pixel size: an image's natural size (its `width` is how big it is shown), else its `width` and `height`; 0 when unknown. */
function pixelSize(image: CanvasImageSource): { w: number; h: number } {
  if ('naturalWidth' in image)
    return { w: Number(image.naturalWidth), h: Number(image.naturalHeight) }
  const sized = image as { width?: unknown; height?: unknown }
  return { w: Number(sized.width) || 0, h: Number(sized.height) || 0 }
}

/**
 * One strip of the painting as it is shown, the `patches` that are on
 * included, drawn onto `c`: `strip` is the strip in the painting's own pixels
 * and `to` where it goes on the canvas. A patch is cut at the same share of
 * itself as the strip is of the painting, whatever its own pixel size (one of
 * unknown size is taken to be the painting's). The caller reads the patches
 * once per frame (`from.patches?.()`), not once per strip.
 */
export function drawStrip(
  c: DrawingContext,
  from: PictureSource,
  patches: readonly CanvasImageSource[],
  strip: { sx: number; sy: number; sw: number; sh: number },
  to: { dx: number; dy: number; dw: number; dh: number },
): void {
  const { sx, sy, sw, sh } = strip
  c.drawImage(from.image, sx, sy, sw, sh, to.dx, to.dy, to.dw, to.dh)
  for (const patch of patches) {
    const size = pixelSize(patch)
    const fx = (size.w || from.width) / from.width
    const fy = (size.h || from.height) / from.height
    c.drawImage(
      patch,
      sx * fx,
      sy * fy,
      sw * fx,
      sh * fy,
      to.dx,
      to.dy,
      to.dw,
      to.dh,
    )
  }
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
 * The flared painting laid over the layer's shape on `c`, cut to `mask`'s soft
 * edge where the browser can make one (an offscreen canvas, at the canvas's
 * own resolution), else with the shape's hard line.
 */
export function flareInside(
  c: CanvasRenderingContext2D,
  layer: Layer,
  rect: Rect,
  env: SceneEnv,
  from: PictureSource,
  alpha: number,
  mask: ShapeMask | null,
): void {
  const { width, height } = env
  const pixels = c.canvas ? c.canvas.width / width : 1
  const o = env.scratchContext(
    Math.max(1, Math.round(width * pixels)),
    Math.max(1, Math.round(height * pixels)),
  )
  if (!o || !mask) {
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
  o.globalAlpha = 1
  o.globalCompositeOperation = 'destination-in'
  o.drawImage(mask.canvas, mask.x, mask.y, mask.w, mask.h)
  o.globalCompositeOperation = 'source-over'
  c.drawImage(o.canvas, 0, 0, width, height)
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
