/** Mist: wide low puffs drifting across the lower picture, or inside a drawn shape. */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED, band } from '../motionSettings'
import { floatCount, rnd, spanAcross } from '../motionGeometry'
import { areaOf, comeBackIn, fadeAt, placeIn } from '../motionDrawing'
import type { Layer, SceneEnv } from '../motionKind'

/** How much of itself a mist puff of radius `r` centred at (`x`, `y`) shows: it is gone before its flat top or bottom, or its sides, reach the line, so the line never cuts one. */
function fadeOfPuff(
  layer: Layer,
  env: SceneEnv,
  x: number,
  y: number,
  r: number,
): number {
  return Math.min(
    fadeAt(layer, env, x, y),
    fadeAt(layer, env, x, y - 0.2 * r),
    fadeAt(layer, env, x, y + 0.2 * r),
    fadeAt(layer, env, x - 0.5 * r, y),
    fadeAt(layer, env, x + 0.5 * r, y),
  )
}

/** The mist's module: flattened soft puffs that slide to the right. */
export const mist = defineKind({
  type: 'mist',
  title: 'Mist',
  spot: false,
  settings: [AMOUNT, SPEED],
  defaultSpot: band(0, 0.6, 1, 1),
  seed(layer, rect, _env, { u, amount, speed }) {
    const count = floatCount(6, areaOf(layer), amount)
    for (let i = 0; i < count; i++) {
      // In a drawn shape the puffs lie in rows spread over the whole of it.
      const y = layer.points
        ? rect.y + rect.h * (0.1 + (0.8 * (i + 0.5)) / count)
        : rect.y + rect.h * (0.6 + (0.3 * i) / count)
      const span = layer.points ? spanAcross(layer.points, 'row', y) : null
      const lost = layer.points && !span ? placeIn(layer, rect) : null
      if (layer.points && !span && !lost) break
      layer.parts.push({
        x: span
          ? span.min + rnd() * (span.max - span.min)
          : lost
            ? lost.x
            : rect.x + rnd() * rect.w,
        y: lost ? lost.y : y,
        vx: (0.12 + rnd() * 0.14) * u * speed,
        vy: 0,
        // A puff in a drawn shape is no wider than the shape, nor higher.
        r: Math.min(
          (260 + rnd() * 200) * u,
          layer.points ? Math.min(rect.w / 2, rect.h) : Infinity,
        ),
        l: 0,
        m: 0,
        ph: 0,
      })
    }
  },
  tick(layer, rect) {
    for (const p of layer.parts) {
      p.x += p.vx
      if (layer.points) {
        comeBackIn(layer, rect, p)
        continue
      }
      if (p.x - p.r > rect.x + rect.w) p.x = rect.x - p.r
    }
  },
  draw(c, layer, _rect, env) {
    for (const p of layer.parts) {
      if (layer.points)
        c.globalAlpha = layer.alpha * fadeOfPuff(layer, env, p.x, p.y, p.r)
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
      g.addColorStop(0, 'rgba(240,244,240,.22)')
      g.addColorStop(1, 'rgba(240,244,240,0)')
      c.save()
      // The height the puff is flattened about. In a drawn shape it is the
      // puff's own, so it lands where `fadeOfPuff` looked and the shape's line
      // never cuts it; with no shape there is no line, and the puff rides
      // higher than `p.y`.
      const pivot = layer.points ? p.y : p.y * 0.8
      c.translate(0, pivot)
      c.scale(1, 0.2)
      c.translate(0, -pivot)
      c.fillStyle = g
      c.beginPath()
      c.arc(p.x, p.y, p.r, 0, 7)
      c.fill()
      c.restore()
    }
  },
})
