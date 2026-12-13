/** Rain: pale streaks slanting down over the picture, or inside a drawn shape, splashing in rings. */
import { defineKind } from '../motionKind'
import { SPECK_EDGE } from '../shapeEdge'
import { AMOUNT, SPEED, WHOLE_PICTURE } from '../motionSettings'
import {
  BASE_HEIGHT,
  BASE_WIDTH,
  dueCount,
  floatCount,
  rnd,
} from '../motionGeometry'
import { allowed, areaOf, fade } from '../motionDrawing'
import type { Layer, Particle, Rect } from '../motionKind'

/** How far rain moves to the left for each pixel it falls. */
const RAIN_SLANT = 0.22
/** The streaks of rain on a 1280 × 720 canvas at amount 1. */
const RAIN_STREAKS = 400
/** The splashes that land on a tick over a 1280 × 720 canvas at amount and speed 1: about 70 a second. */
const RAIN_SPLASHES_PER_TICK = 70 / 60
/** The ticks a splash ring takes to widen and fade: a third of a second. */
const SPLASH_TICKS = 20

/** The splash rings of each rain layer, apart from its streaks so `count` counts the streaks. */
const splashesOfLayer = new WeakMap<Layer, Particle[]>()

/** The splash rings of `layer`, made on first use. */
function splashesOf(layer: Layer): Particle[] {
  let splashes = splashesOfLayer.get(layer)
  if (!splashes) {
    splashes = []
    splashesOfLayer.set(layer, splashes)
  }
  return splashes
}

/** A streak of rain with its head at height `y`, anywhere across the rectangle the slant brings it into: its fall in `vx`, `vy`, its length in `r` and its brightness in `ph`. */
function streak(rect: Rect, y: number, u: number, speed: number): Particle {
  const vy = (20 + rnd() * 9) * u * speed
  return {
    x:
      rect.x +
      rnd() * (rect.w + RAIN_SLANT * rect.h) -
      RAIN_SLANT * (y - rect.y),
    y,
    vx: -RAIN_SLANT * vy,
    vy,
    r: (18 + rnd() * 16) * u,
    l: 0,
    m: 0,
    ph: 0.16 + rnd() * 0.24,
  }
}

/** Rain's module: the streaks fall, one past the bottom starts again above the top, and splashes land in the lower third of the layer's rectangle, inside its shape. */
export const rain = defineKind({
  type: 'rain',
  title: 'Rain',
  spot: false,
  edge: SPECK_EDGE,
  settings: [AMOUNT, SPEED],
  defaultSpot: WHOLE_PICTURE,
  seed(layer, rect, _env, { u, amount, speed }) {
    splashesOfLayer.set(layer, [])
    // Over the rectangle widened to the right by the slant, so the rain
    // that slants in covers its left side too, as densely as the rest.
    const widened = (rect.w + RAIN_SLANT * rect.h) / rect.w
    for (
      let i = 0;
      i < floatCount(RAIN_STREAKS, areaOf(layer) * widened, amount);
      i++
    ) {
      const y = rect.y + rnd() * rect.h
      layer.parts.push(streak(rect, y, u, speed))
    }
  },
  tick(layer, rect, _env, _t, { u, amount, speed }) {
    for (let i = 0; i < layer.parts.length; i++) {
      const p = layer.parts[i]
      p.x += p.vx
      p.y += p.vy
      if (p.y - p.r > rect.y + rect.h)
        layer.parts[i] = streak(rect, rect.y - rnd() * p.vy, u, speed)
    }
    const splashes = splashesOf(layer)
    for (let i = splashes.length - 1; i >= 0; i--)
      if (++splashes[i].l >= SPLASH_TICKS) splashes.splice(i, 1)
    const share = areaOf(layer) / (BASE_WIDTH * BASE_HEIGHT)
    if (share <= 0) return
    const interval = 1 / (RAIN_SPLASHES_PER_TICK * share)
    for (let d = dueCount(layer.ticks, interval, amount * speed); d > 0; d--)
      for (let k = 0; k < 20; k++) {
        const x = rect.x + rnd() * rect.w
        const y = rect.y + rect.h * (2 / 3 + rnd() / 3)
        if (!allowed(layer, x, y)) continue
        splashes.push({ x, y, vx: 0, vy: 0, r: u, l: 0, m: 0, ph: 0 })
        break
      }
  },
  draw(c, layer, _rect, _env, { u, edge }) {
    c.lineCap = 'round'
    c.lineWidth = 1.1 * u
    for (const p of layer.parts) {
      // Faded at its middle, so a streak half out of the shape still shows
      // the half the clip leaves in it.
      fade(c, layer, edge, p.x + (RAIN_SLANT * p.r) / 2, p.y - p.r / 2)
      c.strokeStyle = `rgba(214,224,238,${p.ph})`
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(p.x + RAIN_SLANT * p.r, p.y - p.r)
      c.stroke()
    }
    c.lineWidth = u
    for (const q of splashesOf(layer)) {
      fade(c, layer, edge, q.x, q.y)
      const f = q.l / SPLASH_TICKS
      const r = (1 + 5 * f) * q.r
      c.strokeStyle = `rgba(220,228,240,${0.5 * (1 - f)})`
      c.beginPath()
      c.ellipse(q.x, q.y, r, r * 0.35, 0, 0, 7)
      c.stroke()
    }
  },
})
