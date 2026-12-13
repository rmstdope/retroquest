/**
 * Drips: a drop swells at the top of a drawn shape, falls, and splashes in a
 * small ring at the shape's foot. Its colour is the painting's where it forms,
 * lifted towards white, with a thin dark rim so it shows on pale stone too:
 * drips from a black fountain are dark. Draw a narrow shape from where it
 * drips to where it lands.
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { due, rnd, spanAcross } from '../motionGeometry'
import { pictureColour, spotPoints, towardsWhite } from '../spotFrame'

/** How many ticks apart drops form at amount and speed 1 (both make them come more often; at speed nought none form), for a shape about 60 pixels wide (a wider one drips more often). */
const DRIP_TICKS = 16
/** How long a splash lasts, in milliseconds. */
const SPLASH_MS = 380
/** The size a drop swells to, for a 1920 pixel wide picture. */
const DROP_SIZE = 3.6

/** Drips' module: each drop is a speck, with `ph` the time it has left to swell (then falling), `m` where it lands and `l` its splash's age (-1 before it lands). */
export const drips = defineKind({
  type: 'drips',
  title: 'Drips',
  spot: true,
  edge: 'clipped',
  settings: [AMOUNT, SPEED],
  tick(layer, rect, env, _t, { u, amount, speed }) {
    const points = spotPoints(layer, env)
    if (points.length < 3) return
    const parts = layer.parts
    const k = env.k()
    const share = Math.max(0.25, Math.min(1.5, rect.w / (60 * k)))
    if (
      amount > 0 &&
      due(layer.ticks, Math.round(DRIP_TICKS / share), amount * speed)
    ) {
      const x = rect.x + rnd() * rect.w
      const column = spanAcross(points, 'column', x)
      if (column)
        parts.push({
          x,
          y: column.min + 2,
          vx: 0,
          vy: 0,
          r: 0,
          l: -1,
          m: column.max,
          ph: 200 + rnd() * 500,
        })
    }
    const fall = 0.06 * u * speed
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]
      if (p.l >= 0) {
        p.l += 16.7
        if (p.l > SPLASH_MS) parts.splice(i, 1)
        continue
      }
      if (p.ph > 0) {
        p.ph -= 16.7 * speed
        p.r = Math.min(DROP_SIZE * k + 0.8, p.r + 0.05 * k * speed)
        continue
      }
      p.vy += fall
      p.y += p.vy
      if (p.y >= p.m) {
        p.y = p.m
        p.l = 0
      }
    }
  },
  draw(c, layer, _rect, env) {
    const k = env.k()
    for (const p of layer.parts) {
      const colour = towardsWhite(
        pictureColour(env, p.x, p.y - 4, [200, 220, 235]),
        0.65,
      )
      if (p.l >= 0) {
        const s = p.l / SPLASH_MS
        c.strokeStyle = `rgba(${colour},${0.9 * (1 - s)})`
        c.lineWidth = 1.6 * k + 0.4
        c.beginPath()
        c.ellipse(
          p.x,
          p.y,
          (3 + 16 * s) * k,
          (1 + 4.5 * s) * k,
          0,
          0,
          2 * Math.PI,
        )
        c.stroke()
        continue
      }
      if (p.vy > 0.5) {
        c.strokeStyle = `rgba(${colour},0.6)`
        c.lineWidth = p.r * 1.1
        c.beginPath()
        c.moveTo(p.x, p.y - p.vy * 5)
        c.lineTo(p.x, p.y)
        c.stroke()
      }
      c.fillStyle = `rgba(${colour},1)`
      c.strokeStyle = 'rgba(20,30,40,0.45)'
      c.lineWidth = 0.6 * k + 0.3
      c.beginPath()
      c.ellipse(
        p.x,
        p.y,
        p.r * 0.8,
        p.r * (p.ph > 0 ? 1 : 1.3),
        0,
        0,
        2 * Math.PI,
      )
      c.fill()
      c.stroke()
      c.fillStyle = 'rgba(255,255,255,0.95)'
      c.beginPath()
      c.arc(p.x - p.r * 0.25, p.y - p.r * 0.3, p.r * 0.3, 0, 2 * Math.PI)
      c.fill()
    }
  },
})
