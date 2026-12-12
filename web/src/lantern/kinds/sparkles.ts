/**
 * Magic sparkles: small, faint four-pointed lights rise from the area drawn
 * for them, twinkle and fade, tinted by the painting under them.
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { floatCount, polygonArea, rnd } from '../motionGeometry'
import { placeIn } from '../motionDrawing'
import {
  insideFade,
  pictureColour,
  spotPoints,
  towardsWhite,
} from '../spotFrame'

/** Magic sparkles' module: each sparkle is a speck rising at `vy`, with `r` its size and `l` its life (0 to 1). */
export const sparkles = defineKind({
  type: 'sparkles',
  title: 'Magic sparkles',
  spot: true,
  settings: [AMOUNT, SPEED],
  tick(layer, rect, env, _t, { u, amount, speed }) {
    const points = spotPoints(layer, env)
    if (points.length < 3) return
    const parts = layer.parts
    const want = amount > 0 ? floatCount(110, polygonArea(points), amount) : 0
    const placing = { ...layer, points }
    while (parts.length < want) {
      const at = placeIn(placing, rect)
      if (!at) break
      parts.push({
        x: at.x,
        y: at.y,
        vx: 0,
        vy: -(0.08 + rnd() * 0.22),
        r: (1 + rnd() * 2) * env.k(),
        l: 0,
        m: 0.004 + rnd() * 0.005,
        ph: rnd() * 6,
      })
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]
      p.y += p.vy * u * speed
      p.x += Math.sin(env.clock / 800 + p.ph) * 0.1 * u * speed
      p.l += p.m * speed
      if (p.l >= 1) parts.splice(i, 1)
    }
  },
  draw(c, layer, rect, env) {
    const points = spotPoints(layer, env)
    const margin = Math.min(20 * env.unit(), 0.25 * Math.min(rect.w, rect.h))
    const k = env.k()
    for (const p of layer.parts) {
      const twinkle = 0.55 + 0.45 * Math.sin(env.clock / 160 + p.ph * 3)
      const a =
        0.8 *
        Math.sin(Math.PI * p.l) *
        twinkle *
        Math.max(0.3, insideFade(points, p.x, p.y, margin))
      if (a <= 0.02) continue
      const colour = towardsWhite(
        pictureColour(env, p.x, p.y, [230, 240, 255]),
        0.75,
      )
      const s = p.r * (0.7 + 0.3 * twinkle)
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 2.2)
      g.addColorStop(0, `rgba(${colour},${a * 0.5})`)
      g.addColorStop(1, `rgba(${colour},0)`)
      c.globalCompositeOperation = 'lighter'
      c.fillStyle = g
      c.beginPath()
      c.arc(p.x, p.y, s * 2.2, 0, 2 * Math.PI)
      c.fill()
      c.globalCompositeOperation = 'source-over'
      c.strokeStyle = `rgba(255,255,255,${a * 0.7})`
      c.lineWidth = 0.8 * k + 0.3
      c.beginPath()
      c.moveTo(p.x - s * 1.8, p.y)
      c.lineTo(p.x + s * 1.8, p.y)
      c.moveTo(p.x, p.y - s * 1.8)
      c.lineTo(p.x, p.y + s * 1.8)
      c.stroke()
    }
  },
})
