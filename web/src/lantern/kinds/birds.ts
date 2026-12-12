/**
 * Distant birds: every so often a small flock of one to four birds flies
 * across the sky drawn for them, from one side to the other, wings beating.
 * Draw the open sky they cross.
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { rnd } from '../motionGeometry'
import { insideFade, spotPoints } from '../spotFrame'

/** The shortest wait between flocks at amount and speed 1, and how much longer it may be, in milliseconds; at speed nought none come. */
const WAIT_MS = 7000
const WAIT_SPREAD_MS = 14000

/** Distant birds' module: the first speck is the timer (`m`, the milliseconds to the next flock); every other speck is a bird, with `r` its size and `m` how long a wingbeat takes. */
export const birds = defineKind({
  type: 'birds',
  title: 'Distant birds',
  spot: true,
  settings: [AMOUNT, SPEED],
  seed(layer) {
    layer.parts.push({ x: 0, y: 0, vx: 0, vy: 0, r: -1, l: 0, m: 0, ph: 0 })
  },
  tick(layer, rect, env, _t, { u, amount, speed }) {
    const parts = layer.parts
    const timer = parts[0]
    if (!timer) return
    timer.m -= 16.7 * speed
    if (timer.m <= 0 && amount > 0 && speed > 0) {
      timer.m = (WAIT_MS + rnd() * WAIT_SPREAD_MS) / amount
      const fromLeft = rnd() < 0.5
      const count = 1 + Math.floor(rnd() * 4)
      const height = rect.y + rect.h * (0.2 + rnd() * 0.6)
      const pace = (0.35 + rnd() * 0.3) * (fromLeft ? 1 : -1)
      const k = env.k()
      for (let i = 0; i < count; i++)
        parts.push({
          x:
            (fromLeft ? rect.x - 10 : rect.x + rect.w + 10) -
            Math.sign(pace) * i * (14 + rnd() * 16) * k,
          y: height + (rnd() - 0.5) * 30 * k,
          vx: pace * (0.9 + rnd() * 0.2),
          vy: 0,
          r: (4 + rnd() * 3) * k,
          l: 1,
          m: 110 + rnd() * 60,
          ph: rnd() * 6,
        })
    }
    for (let i = parts.length - 1; i >= 1; i--) {
      const p = parts[i]
      p.x += p.vx * u * speed
      p.y += Math.sin(env.clock / 900 + p.ph) * 0.08 * u
      if (
        (p.vx > 0 && p.x > rect.x + rect.w + 40) ||
        (p.vx < 0 && p.x < rect.x - 40)
      )
        parts.splice(i, 1)
    }
  },
  draw(c, layer, rect, env) {
    const points = spotPoints(layer, env)
    const margin = Math.min(50 * env.unit(), rect.w * 0.2)
    const k = env.k()
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.lineWidth = 1.3 * k + 0.3
    for (const p of layer.parts.slice(1)) {
      const a = 0.75 * insideFade(points, p.x, p.y, margin)
      if (a <= 0.01) continue
      const flap = Math.sin(env.clock / p.m + p.ph)
      const s = p.r
      c.strokeStyle = `rgba(40,40,52,${a})`
      c.beginPath()
      c.moveTo(p.x - s, p.y - s * 0.55 * flap)
      c.quadraticCurveTo(
        p.x - s * 0.4,
        p.y - s * 0.15 - s * 0.3 * flap,
        p.x,
        p.y,
      )
      c.quadraticCurveTo(
        p.x + s * 0.4,
        p.y - s * 0.15 - s * 0.3 * flap,
        p.x + s,
        p.y - s * 0.55 * flap,
      )
      c.stroke()
    }
  },
})
