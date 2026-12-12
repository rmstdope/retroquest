/**
 * Drifting clouds: puffy clusters with lit tops and shaded undersides,
 * coloured by the painted sky, sliding to the right across the shape drawn
 * for them and coming round again on the left. They thin to nothing before
 * any edge of the shape inside the picture. The arithmetic is in `clouds.ts`.
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED, STRENGTH } from '../motionSettings'
import { pointPosition, rnd } from '../motionGeometry'
import { lightOf } from '../motionDrawing'
import {
  CLOUD_PICTURE_WIDTH,
  cloudCount,
  fadeAlpha,
  fadeBand,
  innerEdges,
  makePuffs,
  mixRgb,
  skyTint,
} from '../clouds'
import type { CloudTint } from '../clouds'
import type { Rgb } from '../lightShafts'
import type {
  DrawingContext,
  Layer,
  Particle,
  Pt,
  Rect,
  SceneEnv,
} from '../motionKind'

/** How far a cloud drifts in a tick at Speed 1, in pixels of a 960 wide picture. */
const PACE = 0.3
/** How much a cloud's own speed may differ from the effect's, as a share of it. */
const PACE_SPREAD = 0.3
/** A cloud's width in pixels of a 960 wide picture: at least this, plus up to `WIDTH_SPREAD`. */
const WIDTH = 150
const WIDTH_SPREAD = 140
/** A cloud's height as a share of its width. */
const HEIGHT_SHARE = 0.38
/** A cloud is wholly past a side of the shape once its centre is this share of its width beyond it. */
const REACH = 0.9
/** How solid a cloud is at Strength 1, and at most. */
const SOLID = 0.7
const SOLID_MAX = 1.3
/** How far the light reaches, in pixels of a 1920 wide picture, and how far it whitens a cloud at it. */
const LIGHT_REACH = 360
const LIGHT_LIFT = 0.35

/** Where a layer's clouds are drawn before the mask cuts them and they are laid on the frame. */
interface Sheet {
  buffer: OffscreenCanvas
  context: OffscreenCanvasRenderingContext2D
  mask: OffscreenCanvas
  /** Buffer pixels to a scene pixel. */
  scale: number
}

/** Each layer's sheet, made at its first frame and dropped when the layer is seeded anew. */
const sheets = new WeakMap<Layer, Sheet>()
/** Each layer's tint, with the colour sample it was read from. */
const tints = new WeakMap<
  Layer,
  { data: Uint8ClampedArray | null; tint: CloudTint }
>()

/** How wide the whole picture is drawn on the canvas. */
function drawnWidth(env: SceneEnv): number {
  return env.cover() * env.picture.width
}

/** The corners of the layer's shape on the canvas: its drawn shape, else its rectangle. */
function shapeOf(layer: Layer, rect: Rect, env: SceneEnv): Pt[] {
  const canvas = { width: env.width, height: env.height }
  return (
    layer.spec.polygon?.map((p) => pointPosition(p, canvas, env.picture)) ?? [
      { x: rect.x, y: rect.y },
      { x: rect.x + rect.w, y: rect.y },
      { x: rect.x + rect.w, y: rect.y + rect.h },
      { x: rect.x, y: rect.y + rect.h },
    ]
  )
}

/** The box around `points`, whether or not the canvas shows all of it. */
function boundsOf(points: readonly Pt[]): Rect {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

/** The layer's shape in picture fractions: as drawn, else its rectangle read back from the canvas. */
function fractionsOf(layer: Layer, points: Pt[], env: SceneEnv): Pt[] {
  if (layer.spec.polygon) return layer.spec.polygon
  const origin = pointPosition(
    { x: 0, y: 0 },
    { width: env.width, height: env.height },
    env.picture,
  )
  return points.map((p) => ({
    x: (p.x - origin.x) / drawnWidth(env),
    y: (p.y - origin.y) / (env.cover() * env.picture.height),
  }))
}

/** A new sheet over the layer's visible rectangle with its fade mask made; null where there is no offscreen canvas. */
function makeSheet(layer: Layer, rect: Rect, env: SceneEnv): Sheet | null {
  if (typeof OffscreenCanvas === 'undefined') return null
  const scale = Math.min(1, CLOUD_PICTURE_WIDTH / drawnWidth(env))
  const width = Math.max(1, Math.ceil(rect.w * scale))
  const height = Math.max(1, Math.ceil(rect.h * scale))
  const buffer = new OffscreenCanvas(width, height)
  const mask = new OffscreenCanvas(width, height)
  const context = buffer.getContext('2d')
  const maskContext = mask.getContext('2d')
  if (!context || !maskContext) return null
  const points = shapeOf(layer, rect, env)
  const edges = innerEdges(points, fractionsOf(layer, points, env))
  const bounds = boundsOf(points)
  const band = fadeBand(bounds.w, bounds.h, drawnWidth(env))
  const image = maskContext.createImageData(width, height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      image.data[(y * width + x) * 4 + 3] = Math.round(
        255 *
          fadeAlpha(
            points,
            edges,
            band,
            rect.x + (x + 0.5) / scale,
            rect.y + (y + 0.5) / scale,
          ),
      )
  maskContext.putImageData(image, 0, 0)
  return { buffer, context, mask, scale }
}

/** The layer's tint from the painting as it is now. */
function tintOf(layer: Layer, env: SceneEnv, fractions: Pt[]): CloudTint {
  const data = env.pictureColours()
  const known = tints.get(layer)
  if (known && known.data === data) return known.tint
  const tint = skyTint(data, fractions)
  tints.set(layer, { data, tint })
  return tint
}

/** One soft round blot with the colour stops `stops` (each a place and an opacity) of `colour`. */
function blot(
  c: DrawingContext,
  x: number,
  y: number,
  r: number,
  colour: Rgb,
  stops: readonly (readonly [number, number])[],
): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  for (const [at, alpha] of stops)
    g.addColorStop(at, `rgba(${colour.join(',')},${Math.min(1, alpha)})`)
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
}

/** Draw every cloud onto `c`, each its shaded underside first and its lit top over it. */
function drawClouds(
  c: DrawingContext,
  layer: Layer,
  env: SceneEnv,
  tint: CloudTint,
  solid: number,
): void {
  const light = lightOf(layer, env)
  const reach = LIGHT_REACH * env.k()
  const lift = (colour: Rgb, p: Particle): Rgb =>
    mixRgb(
      colour,
      [255, 255, 255],
      LIGHT_LIFT *
        Math.max(0, 1 - Math.hypot(p.x - light.x, p.y - light.y) / reach),
    )
  const clouds = new Map<number, Particle[]>()
  for (const p of layer.parts) {
    const cloud = clouds.get(p.l)
    if (cloud) cloud.push(p)
    else clouds.set(p.l, [p])
  }
  for (const puffs of clouds.values()) {
    for (const p of puffs)
      blot(c, p.x, p.y + p.r * 0.3, p.r, lift(tint.shade, p), [
        [0, 0.4 * solid],
        [1, 0],
      ])
    for (const p of puffs)
      blot(c, p.x, p.y - p.r * 0.08, p.r, lift(tint.light, p), [
        [0, 0.9 * solid],
        [0.5, 0.6 * solid],
        [1, 0],
      ])
  }
}

/** The clouds' module. A speck is one puff: `l` its cloud, `m` how far it lies from the cloud's centre, `ph` the cloud's width. */
export const clouds = defineKind({
  type: 'clouds',
  title: 'Drifting clouds',
  spot: true,
  settings: [AMOUNT, SPEED, STRENGTH],
  seed(layer, rect, env, { amount, speed }) {
    sheets.delete(layer)
    const bounds = boundsOf(shapeOf(layer, rect, env))
    const s = drawnWidth(env) / CLOUD_PICTURE_WIDTH
    const count = cloudCount(bounds.w / s, amount)
    for (let c = 0; c < count; c++) {
      const width = (WIDTH + rnd() * WIDTH_SPREAD) * s
      // Spread in even slots, so a few clouds do not start in one clump.
      const cx =
        bounds.x -
        width * 0.7 +
        ((c + rnd()) / count) * (bounds.w + width * 1.4)
      const cy = bounds.y + bounds.h * (0.2 + rnd() * 0.6)
      const vx = PACE * s * speed * (1 + (rnd() * 2 - 1) * PACE_SPREAD)
      for (const puff of makePuffs(width, width * HEIGHT_SHARE))
        layer.parts.push({
          x: cx + puff.dx,
          y: cy + puff.dy,
          vx,
          vy: 0,
          r: puff.r,
          l: c,
          m: puff.dx,
          ph: width,
        })
    }
  },
  tick(layer, rect, env) {
    const bounds = boundsOf(shapeOf(layer, rect, env))
    for (const p of layer.parts) {
      p.x += p.vx
      if (p.x - p.m - REACH * p.ph > bounds.x + bounds.w)
        p.x = bounds.x - REACH * p.ph + p.m
    }
  },
  draw(c, layer, rect, env) {
    const strength = env.setting(layer, 'strength')
    if (strength <= 0 || layer.parts.length === 0) return
    const solid = Math.min(SOLID_MAX, SOLID * strength)
    const points = shapeOf(layer, rect, env)
    const tint = tintOf(layer, env, fractionsOf(layer, points, env))
    let sheet = sheets.get(layer)
    if (!sheet) {
      const made = makeSheet(layer, rect, env)
      // With no offscreen canvas the clouds lie straight on the frame, held to the shape by the scene's clip.
      if (!made) return drawClouds(c, layer, env, tint, solid)
      sheet = made
      sheets.set(layer, sheet)
    }
    const { buffer, context, mask, scale } = sheet
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.globalCompositeOperation = 'source-over'
    context.clearRect(0, 0, buffer.width, buffer.height)
    context.setTransform(scale, 0, 0, scale, -rect.x * scale, -rect.y * scale)
    drawClouds(context, layer, env, tint, solid)
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.globalCompositeOperation = 'destination-in'
    context.drawImage(mask, 0, 0)
    c.drawImage(
      buffer,
      rect.x,
      rect.y,
      buffer.width / scale,
      buffer.height / scale,
    )
  },
})
