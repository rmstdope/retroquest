/** Drifting clouds: soft puffs sliding across the sky, lit near the light. */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { rnd } from '../motionGeometry'
import { lightOf } from '../motionDrawing'

/** The clouds' module: clusters of puffs that drift to the right and come round again on the left. */
export const clouds = defineKind({
  type: 'clouds',
  title: 'Drifting clouds',
  spot: true,
  settings: [AMOUNT, SPEED],
  seed(layer, rect, env, { amount, speed }) {
    const k = env.k()
    const count = amount > 0 ? Math.max(1, Math.round(5 * amount)) : 0
    for (let c = 0; c < count; c++) {
      const cx = rect.x + ((c + rnd()) / count) * rect.w
      const cy = rect.y + rnd() * rect.h
      const v = (0.1 + rnd() * 0.1) * k * speed
      const base = 0.1 + rnd() * 0.08
      for (let b = 0; b < 8; b++)
        layer.parts.push({
          x: cx + rnd() * 380 * k,
          y: cy + (rnd() - 0.5) * 50 * k,
          vx: v,
          vy: 0,
          r: (50 + rnd() * 70) * k,
          l: c,
          m: 0,
          ph: base,
        })
    }
  },
  tick(layer, rect, env) {
    for (const p of layer.parts) {
      p.x += p.vx
      if (p.x - p.r > rect.x + rect.w) p.x -= rect.w + 500 * env.k()
    }
  },
  draw(c, layer, _rect, env) {
    const light = lightOf(layer, env)
    for (const p of layer.parts) {
      const lit = Math.max(
        0,
        1 - Math.hypot(p.x - light.x, p.y - light.y) / (360 * env.k()),
      )
      const a = p.ph + lit * 0.12
      const tone = Math.round(170 + lit * 70)
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
      g.addColorStop(0, `rgba(${tone},${tone + 6},${tone + 18},${a})`)
      g.addColorStop(1, `rgba(${tone},${tone + 6},${tone + 18},0)`)
      c.fillStyle = g
      c.beginPath()
      c.arc(p.x, p.y, p.r, 0, 7)
      c.fill()
    }
  },
})
