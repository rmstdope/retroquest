/** Fireflies: a few pulsing greenish lights over the lower picture, or inside a drawn shape. */
import { defineKind } from '../motionKind'
import { SPECK_EDGE } from '../shapeEdge'
import { AMOUNT, SPEED, band } from '../motionSettings'
import { floatCount, rnd } from '../motionGeometry'
import { allowed, areaOf, fade, placeIn } from '../motionDrawing'

/** The fireflies' module: lights that wander a little and glow in turn. */
export const fireflies = defineKind({
  type: 'fireflies',
  title: 'Fireflies',
  spot: false,
  edge: SPECK_EDGE,
  settings: [AMOUNT, SPEED],
  defaultSpot: band(0.1, 0.5, 0.9, 0.9),
  seed(layer, rect, _env, { u, amount }) {
    for (let i = 0; i < floatCount(9, areaOf(layer), amount); i++) {
      const at = layer.points
        ? placeIn(layer, rect)
        : {
            x: rect.x + rect.w * (0.1 + rnd() * 0.8),
            y: rect.y + rect.h * (0.5 + rnd() * 0.4),
          }
      if (!at) break
      layer.parts.push({
        x: at.x,
        y: at.y,
        vx: 0,
        vy: 0,
        r: 12 * u,
        l: 0,
        m: 0,
        ph: rnd() * 6,
      })
    }
  },
  tick(layer, _rect, _env, t, { u, speed }) {
    for (const p of layer.parts) {
      const x = p.x
      const y = p.y
      p.x +=
        Math.sin(t / 900 + p.ph) * (0.5 + 0.5 * Math.sin(p.ph * 3)) * u * speed
      p.y += Math.cos(t / 1200 + p.ph * 2) * 0.4 * u * speed
      // A firefly drifts back inside rather than crossing the line.
      if (!allowed(layer, p.x, p.y)) {
        p.x = x
        p.y = y
      }
    }
  },
  draw(c, layer, _rect, env, { edge }) {
    const t = env.clock
    for (const p of layer.parts) {
      fade(c, layer, edge, p.x, p.y)
      const a = Math.max(0, Math.sin(t / 700 + p.ph))
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
      g.addColorStop(0, `rgba(230,255,130,${a})`)
      g.addColorStop(1, 'rgba(220,255,110,0)')
      c.fillStyle = g
      c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)
    }
  },
})
