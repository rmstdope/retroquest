/** Moon glints: short bright dashes twinkling on water, and a ring now and then. */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { floatCount, rnd } from '../motionGeometry'
import { areaOf, lightOf } from '../motionDrawing'

/** The glints' module: dashes that twinkle, brighter nearer the light, and one ring spreading from one of them in turn. */
export const glints = defineKind({
  type: 'glints',
  title: 'Moon glints',
  spot: true,
  edge: 'clipped',
  settings: [AMOUNT, SPEED],
  seed(layer, rect, env, { amount }) {
    for (let i = 0; i < floatCount(70, areaOf(layer), amount); i++)
      layer.parts.push({
        x: rect.x + rnd() * rect.w,
        y: rect.y + rnd() * rect.h,
        vx: 0,
        vy: 0,
        r: (6 + rnd() * 18) * env.k(),
        l: 0,
        m: 500 + rnd() * 900,
        ph: rnd() * 7,
      })
  },
  draw(c, layer, _rect, env, { speed }) {
    const t = env.clock
    const k = env.k()
    const light = lightOf(layer, env)
    for (const g of layer.parts) {
      const a = Math.pow(Math.max(0, Math.sin((t * speed) / g.m + g.ph)), 4)
      if (a < 0.02) continue
      const near = 1 - Math.min(1, Math.abs(g.x - light.x) / (400 * k))
      c.fillStyle = `rgba(255,250,222,${a * (0.35 + 0.55 * near)})`
      c.fillRect(g.x - g.r / 2, g.y, g.r, 1.6 * k)
    }
    const spread = ((t * speed) / 5200) % 1
    const origin =
      layer.parts[
        Math.floor((t * speed) / 5200) % Math.max(1, layer.parts.length)
      ]
    if (origin) {
      c.strokeStyle = `rgba(255,250,222,${0.5 * (1 - spread)})`
      c.lineWidth = 1.4 * k
      c.beginPath()
      c.ellipse(origin.x, origin.y, 60 * k * spread, 14 * k * spread, 0, 0, 7)
      c.stroke()
    }
  },
})
