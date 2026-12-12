/**
 * Shadow wisps: dark wisps curl and drift about the area drawn for them, each
 * on a slow loop, and most trail a soft tendril that coils, winding and
 * unwinding: a dark core inside a faint violet glow, so it shows on dark stone
 * too. They fade in and out.
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { floatCount, polygonArea, rnd } from '../motionGeometry'
import { placeIn } from '../motionDrawing'
import { insideFade, spotPoints } from '../spotFrame'

/** Shadow wisps' module: each wisp is a speck, with `vx` how fast and which way it curls, `vy` its slow rise, `r` its size and `l` its life (0 to 1). */
export const shadows = defineKind({
  type: 'shadows',
  title: 'Shadow wisps',
  spot: true,
  settings: [AMOUNT, SPEED],
  tick(layer, rect, env, t, { u, amount, speed }) {
    const points = spotPoints(layer, env)
    if (points.length < 3) return
    const parts = layer.parts
    const want = amount > 0 ? floatCount(48, polygonArea(points), amount) : 0
    const placing = { ...layer, points }
    while (parts.length < want) {
      const at = placeIn(placing, rect)
      if (!at) break
      parts.push({
        x: at.x,
        y: at.y,
        vx: (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.8),
        vy: -(0.03 + rnd() * 0.1),
        r: (16 + rnd() * 26) * env.k(),
        l: 0,
        m: 0.0025 + rnd() * 0.003,
        ph: rnd() * 6,
      })
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]
      const turn = p.ph + (t / 2400) * p.vx
      p.x += Math.cos(turn) * 0.22 * u * speed
      p.y += (p.vy + Math.sin(turn) * 0.16) * u * speed
      p.l += p.m * speed
      if (p.l >= 1) parts.splice(i, 1)
    }
  },
  draw(c, layer, rect, env) {
    const points = spotPoints(layer, env)
    const margin = Math.min(40 * env.unit(), 0.25 * Math.min(rect.w, rect.h))
    const t = env.clock
    const k = env.k()
    for (const p of layer.parts) {
      const a =
        Math.min(1, 1.1 * Math.sin(Math.PI * p.l)) *
        insideFade(points, p.x, p.y, margin)
      if (a <= 0.01) continue
      // The wisp: a stretched puff, turning slowly.
      c.save()
      c.translate(p.x, p.y)
      c.rotate(p.ph + (t / 3000) * p.vx)
      c.scale(1.8, 0.7)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, p.r)
      g.addColorStop(0, `rgba(6,2,12,${a * 0.75})`)
      g.addColorStop(0.55, `rgba(10,4,20,${a * 0.5})`)
      g.addColorStop(1, 'rgba(20,10,32,0)')
      c.fillStyle = g
      c.beginPath()
      c.arc(0, 0, p.r, 0, 2 * Math.PI)
      c.fill()
      c.restore()
      if (p.ph <= 2) continue
      // Its tendril: a spiral that winds and unwinds, blurred so it has no hard line.
      const turn = p.ph + (t / 1800) * p.vx
      const coil = 2.2 + 1.2 * Math.sin(t / 2600 + p.ph)
      const length = p.r * 2.6
      c.beginPath()
      c.moveTo(p.x, p.y)
      for (let s = 1; s <= 16; s++) {
        const q = s / 16
        const angle = turn + Math.sign(p.vx) * coil * q * q * Math.PI
        const reach = length * q * (1 - 0.45 * q)
        c.lineTo(
          p.x + Math.cos(angle) * reach * 1.3,
          p.y + Math.sin(angle) * reach * 0.8,
        )
      }
      c.lineCap = 'round'
      c.lineJoin = 'round'
      c.filter = `blur(${(1.6 * k + 0.6).toFixed(1)}px)`
      c.globalCompositeOperation = 'lighter'
      c.strokeStyle = `rgba(110,60,160,${0.22 * a})`
      c.lineWidth = 8 * k + 1
      c.stroke()
      c.globalCompositeOperation = 'source-over'
      c.strokeStyle = `rgba(6,2,12,${0.7 * a})`
      c.lineWidth = 4 * k + 0.8
      c.stroke()
      c.filter = 'none'
    }
  },
})
