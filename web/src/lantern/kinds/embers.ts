/** Embers: sparks rising and burning out over the picture, or inside a drawn shape. */
import { defineKind } from '../motionKind'
import { SPECK_EDGE } from '../shapeEdge'
import { AMOUNT, SPEED, WHOLE_PICTURE } from '../motionSettings'
import {
  BASE_HEIGHT,
  BASE_WIDTH,
  due,
  rnd,
  spanAcross,
} from '../motionGeometry'
import { allowed, areaOf, fade, placeIn } from '../motionDrawing'
import type { Layer, Rect } from '../motionKind'

/** The most ticks between two embers over a drawn shape: ten seconds. */
const EMBER_CEILING = 600

/** Light one ember: in a drawn shape it rises from the bottom of its column and burns out before the shape's top. */
function spawnEmber(layer: Layer, rect: Rect, u: number, speed: number): void {
  const parts = layer.parts
  if (!layer.points) {
    parts.push({
      x: rect.x + rnd() * rect.w,
      y: rect.y + rect.h * (0.7 + rnd() * 0.25),
      vx: (rnd() - 0.5) * 0.25 * u * speed,
      vy: (-0.7 - rnd() * 0.6) * u * speed,
      r: 1.8 * u,
      l: 0,
      m: 120 + rnd() * 130,
      ph: rnd() * 6,
    })
    return
  }
  const rise = placeIn(layer, rect)
  const column = rise ? spanAcross(layer.points, 'column', rise.x) : null
  if (!rise || !column) return
  const y = column.min + (column.max - column.min) * (0.7 + rnd() * 0.25)
  const vy = (-0.7 - rnd() * 0.6) * u * speed
  const life = 120 + rnd() * 130
  parts.push({
    x: rise.x,
    y,
    vx: (rnd() - 0.5) * 0.25 * u * speed,
    vy,
    r: 1.8 * u,
    l: 0,
    m:
      vy < 0
        ? Math.max(1, Math.min(life, (0.9 * (y - column.min)) / -vy))
        : life,
    ph: rnd() * 6,
  })
}

/** Move the live embers and drop the spent ones. */
function emberStep(layer: Layer, t: number, speed: number): void {
  const parts = layer.parts
  for (let i = parts.length - 1; i >= 0; i--) {
    const e = parts[i]
    const drift = e.vx + Math.sin(t / 300 + e.ph) * 0.25 * speed
    if (allowed(layer, e.x + drift, e.y + e.vy)) e.x += drift
    e.y += e.vy
    e.l++
    if (e.l > e.m) parts.splice(i, 1)
  }
}

/** The embers' module: sparks that light now and then, rise and cool. */
export const embers = defineKind({
  type: 'embers',
  title: 'Embers',
  spot: false,
  edge: SPECK_EDGE,
  settings: [AMOUNT, SPEED],
  defaultSpot: WHOLE_PICTURE,
  tick(layer, rect, _env, t, { u, amount, speed }) {
    if (
      due(
        layer.ticks,
        Math.min(
          layer.points ? EMBER_CEILING : Infinity,
          Math.round(24 / (areaOf(layer) / (BASE_WIDTH * BASE_HEIGHT))),
        ),
        amount,
      )
    )
      spawnEmber(layer, rect, u, speed)
    emberStep(layer, t, speed)
  },
  draw(c, layer, _rect, _env, { edge }) {
    for (const e of layer.parts) {
      fade(c, layer, edge, e.x, e.y)
      const k = 1 - e.l / e.m
      c.fillStyle = `rgba(255,${120 + Math.round(70 * k)},40,${0.95 * k})`
      c.beginPath()
      c.arc(e.x, e.y, e.r, 0, 7)
      c.fill()
    }
  },
})
