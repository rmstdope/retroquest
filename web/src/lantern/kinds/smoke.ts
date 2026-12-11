/** Smoke: puffs rising from the lower part of its spot and spreading as they go. */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { due, rnd } from '../motionGeometry'

/** The smoke's module: puffs that rise, drift, widen and fade; they spread past the spot, so it is not held to its shape. */
export const smoke = defineKind({
  type: 'smoke',
  title: 'Smoke',
  spot: true,
  settings: [AMOUNT, SPEED],
  clipToShape: false,
  tick(layer, rect, _env, t, { u, amount, speed }) {
    const parts = layer.parts
    if (due(layer.ticks - 1, 22, amount))
      parts.push({
        x: rect.x + rect.w * (0.3 + rnd() * 0.4),
        y: rect.y + rect.h * 0.9,
        vx: 0,
        vy: -0.55 * u * speed,
        r: Math.min(18 * u, rect.w / 2),
        l: 0,
        m: 0,
        ph: rnd() * 6,
      })
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]
      p.y += p.vy
      p.x += Math.sin(t / 900 + p.ph) * 0.3 * u * speed
      p.r += 0.13 * u
      p.l += 0.0009
      if (p.l >= 0.26 || p.y < rect.y - 40) parts.splice(i, 1)
    }
  },
  draw(c, layer) {
    for (const p of layer.parts) {
      const a = 0.26 - p.l
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
      g.addColorStop(0, `rgba(235,235,232,${a})`)
      g.addColorStop(1, 'rgba(235,235,232,0)')
      c.fillStyle = g
      c.beginPath()
      c.arc(p.x, p.y, p.r, 0, 7)
      c.fill()
    }
  },
})
