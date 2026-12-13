/** Running water: drops thrown from the top of its spot and rings where they land. */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { dueCount, rnd } from '../motionGeometry'

/** The water's module: droplets that arc out and fall, and two rings widening at the foot. */
export const water = defineKind({
  type: 'water',
  title: 'Running water',
  spot: true,
  edge: 'clipped',
  settings: [AMOUNT, SPEED],
  tick(layer, rect, _env, _t, { u, amount, speed }) {
    const parts = layer.parts
    const side = rnd() < 0.5 ? -1 : 1
    for (let d = dueCount(layer.ticks, 2, amount); d > 0; d--)
      parts.push({
        x: rect.x + rect.w * (0.5 + side * rnd() * 0.3),
        y: rect.y + rect.h * 0.1,
        vx: side * (0.2 + rnd() * 0.5) * u * speed,
        vy: (0.6 + rnd() * 0.4) * u * speed,
        r: u,
        l: 0,
        m: 80,
        ph: 0,
      })
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]
      p.vy += 0.12 * u * speed
      p.x += p.vx
      p.y += p.vy
      p.l++
      if (p.y > rect.y + rect.h * 0.85 || p.l > p.m) parts.splice(i, 1)
    }
  },
  draw(c, layer, rect, env, { u, speed }) {
    const t = env.clock
    c.beginPath()
    c.rect(rect.x, rect.y, rect.w, rect.h)
    c.clip()
    c.fillStyle = 'rgba(225,245,255,.85)'
    for (const d of layer.parts) c.fillRect(d.x, d.y, 2 * u, 3 * u)
    for (let i = 0; i < 2; i++) {
      const k = ((t * speed) / 2200 + i / 2) % 1
      c.strokeStyle = `rgba(230,250,255,${0.6 * (1 - k)})`
      c.lineWidth = 1.8 * u
      c.beginPath()
      c.ellipse(
        rect.x + rect.w / 2,
        rect.y + rect.h * 0.88,
        (rect.w / 6) * (0.4 + k * 1.6),
        (rect.h / 20) * (0.4 + k * 2),
        0,
        0,
        7,
      )
      c.stroke()
    }
  },
})
