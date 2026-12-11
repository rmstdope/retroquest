/** Fire: a warm glow flickering over its spot. */
import { defineKind } from '../motionKind'
import { AMOUNT, GLOW, SPEED } from '../motionSettings'

/** The fire's module: a radial glow, brighter at its middle, that flickers. */
export const fire = defineKind({
  type: 'fire',
  title: 'Fire',
  spot: true,
  settings: [AMOUNT, SPEED, GLOW],
  draw(c, layer, rect, env, { u, speed }) {
    const t = env.clock
    const glow = env.setting(layer, 'glow')
    const amount = env.setting(layer, 'amount')
    const flicker =
      0.2 +
      0.09 * Math.sin((t * speed) / 130) +
      0.06 * Math.sin((t * speed) / 57)
    const a = flicker * glow
    const cx = rect.x + rect.w / 2
    const cy = rect.y + rect.h * 0.6
    const radius = (Math.max(rect.w, rect.h) / 2) * amount
    const g = c.createRadialGradient(cx, cy, 6 * u, cx, cy, radius)
    g.addColorStop(0, `rgba(255,170,60,${a + 0.16 * glow})`)
    g.addColorStop(1, 'rgba(255,150,40,0)')
    c.fillStyle = g
    c.fillRect(rect.x, rect.y, rect.w, rect.h)
  },
})
