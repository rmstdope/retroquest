/** Twinkling stars: small points of light that brighten and dim. */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { floatCount, rnd } from '../motionGeometry'
import { areaOf } from '../motionDrawing'

/** The stars' module: fixed points, each twinkling at its own pace. */
export const stars = defineKind({
  type: 'stars',
  title: 'Twinkling stars',
  spot: true,
  edge: 'clipped',
  settings: [AMOUNT, SPEED],
  seed(layer, rect, env, { amount }) {
    for (let i = 0; i < floatCount(90, areaOf(layer), amount); i++)
      layer.parts.push({
        x: rect.x + rnd() * rect.w,
        y: rect.y + rnd() * rect.h,
        vx: 0,
        vy: 0,
        r: (0.8 + rnd() * 1.4) * env.k(),
        l: 0,
        m: 700 + rnd() * 1500,
        ph: rnd() * 7,
      })
  },
  draw(c, layer, _rect, env, { speed }) {
    const t = env.clock
    for (const p of layer.parts) {
      const a = 0.3 + 0.7 * Math.max(0, Math.sin((t * speed) / p.m + p.ph))
      c.fillStyle = `rgba(255,248,230,${a})`
      c.beginPath()
      c.arc(p.x, p.y, p.r, 0, 7)
      c.fill()
    }
  },
})
